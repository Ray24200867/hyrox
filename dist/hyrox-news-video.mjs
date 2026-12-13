const startupTimeout = 10000;
const youtubeURL = 'https://www.youtube-nocookie.com/embed/';
const vimeoURL = 'https://player.vimeo.com/video/';

function loadPlayerAPI(src, getAPI, readyCallback) {
  let pending;
  return () => {
    if (getAPI()) return Promise.resolve(getAPI());
    if (pending) return pending;
    pending = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      const timer = setTimeout(fail, startupTimeout);
      function fail() {
        clearTimeout(timer);
        script.remove();
        reject(new Error('播放器加载失败'));
      }
      function ready() {
        if (!getAPI()) return fail();
        clearTimeout(timer);
        resolve(getAPI());
      }
      if (readyCallback) window[readyCallback] = ready;
      else script.addEventListener('load', ready, { once: true });
      script.addEventListener('error', fail, { once: true });
      script.src = src;
      document.head.append(script);
    }).catch(error => {
      pending = undefined;
      throw error;
    });
    return pending;
  };
}

const loadYouTube = loadPlayerAPI('https://www.youtube.com/iframe_api',
  () => window.YT?.Player ? window.YT : undefined, 'onYouTubeIframeAPIReady');
const loadVimeo = loadPlayerAPI('https://player.vimeo.com/api/player.js', () => window.Vimeo);

function youTubePlayer(YT, frame) {
  return new Promise((resolve, reject) => {
    new YT.Player(frame, {
      events: {
        onReady({ target }) {
          target.mute();
          resolve({
            play: () => target.playVideo(),
            destroy: () => target.destroy(),
          });
        },
        onError: reject,
      },
    });
  });
}

function mountClip(clip, playback) {
  const youtube = clip.link.dataset.provider === 'youtube';
  const frame = document.createElement('iframe');
  const src = new URL((youtube ? youtubeURL : vimeoURL) + clip.link.dataset.hyroxVideo);
  src.search = new URLSearchParams(youtube
    ? { enablejsapi: '1', origin: location.origin, playsinline: '1', autoplay: '0',
      loop: '1', playlist: clip.link.dataset.hyroxVideo }
    : { autoplay: '0', autopause: '0', loop: '1', muted: '1', playsinline: '1', dnt: '1' });
  frame.src = src.href;
  frame.title = clip.link.textContent.trim();
  frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
  frame.allowFullscreen = true;
  frame.referrerPolicy = 'strict-origin-when-cross-origin';
  clip.link.replaceWith(frame);

  const item = { clip, frame };
  playback.items.push(item);
  const provider = youtube ? loadYouTube() : loadVimeo();
  return provider.then(async API => {
    if (playback.stopped || !frame.isConnected) return;
    if (youtube) item.player = await youTubePlayer(API, frame);
    else {
      const player = new API.Player(frame);
      item.player = { play: () => player.play(), destroy: () => player.destroy() };
      await player.ready();
    }
    if (playback.stopped) return item.player.destroy();
    item.ready = true;
  });
}

export function mountNewsVideos(intro) {
  const clips = [...intro.querySelectorAll('[data-hyrox-video]')].map(link => ({
    link, figure: link.closest('figure'), visible: false,
  }));
  const button = intro.querySelector('.hyrox-news-playback');
  if (!button || !clips.length) return;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const compact = matchMedia('(max-width: 780px), (max-width: 1024px) and (pointer: coarse)');
  const required = clips.find(clip => clip.link.dataset.provider === 'youtube');
  let active;
  let visible = false;
  let optedIn = false;
  let paused = false;
  updateButton();

  function updateButton() {
    button.hidden = compact.matches && !active;
    button.textContent = compact.matches ? '停止播放' : active ? '暂停四段影片' : '静音播放四段影片';
    button.setAttribute('aria-pressed', String(Boolean(active)));
  }

  function stop() {
    if (!active) return;
    const previous = active;
    active = undefined;
    previous.stopped = true;
    clearTimeout(previous.timer);
    for (const { clip, frame, player } of previous.items) {
      frame.before(clip.link);
      if (player) Promise.resolve(player.destroy()).catch(() => {});
      frame.remove();
    }
    updateButton();
  }

  async function start(selection = clips) {
    if (active) return;
    const playback = { items: [], stopped: false };
    active = playback;
    updateButton();
    const all = Promise.allSettled(selection.map(clip => mountClip(clip, playback)));
    const timeout = new Promise(resolve => { playback.timer = setTimeout(resolve, startupTimeout); });
    await Promise.race([all, timeout]);
    clearTimeout(playback.timer);
    if (active !== playback) return;

    // Only the single YouTube embed uses that service's autoplay API.
    const ready = playback.items.filter(item => item.ready);
    for (const item of playback.items) {
      if (item.ready) continue;
      item.frame.replaceWith(item.clip.link);
      if (item.player) Promise.resolve(item.player.destroy()).catch(() => {});
    }
    if (!ready.length) {
      paused = true;
      stop();
      return;
    }
    for (const item of ready) Promise.resolve(item.player.play()).catch(() => {});
  }

  function sync() {
    if (compact.matches) {
      if (!visible || document.hidden) stop();
      return;
    }
    const canPlay = visible && required?.visible && !document.hidden;
    if (!canPlay || paused || (reducedMotion.matches && !optedIn)) {
      stop();
    } else {
      start();
    }
  }

  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.target === intro) visible = entry.isIntersecting;
      else if (required) required.visible = entry.intersectionRatio >= .55;
    }
    sync();
  }, { threshold: [0, .55] });
  observer.observe(intro);
  if (required) observer.observe(required.figure);

  for (const clip of clips) {
    clip.link.addEventListener('click', event => {
      if (!compact.matches || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      event.preventDefault();
      stop();
      start([clip]);
    });
  }

  button.addEventListener('click', () => {
    if (compact.matches) {
      stop();
      return;
    }
    paused = Boolean(active);
    optedIn = !paused;
    if (paused) stop();
    else if (visible && !document.hidden) start();
  });
  compact.addEventListener('change', () => {
    stop();
    updateButton();
    sync();
  });
  document.addEventListener('visibilitychange', sync);
  reducedMotion.addEventListener('change', sync);
}
