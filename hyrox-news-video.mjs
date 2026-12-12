const previewDuration = 7000;
const startupTimeout = 9000;
let youtubeReady;

function loadYouTube() {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (!youtubeReady) {
    youtubeReady = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      const timeout = setTimeout(fail, startupTimeout);
      function fail() {
        clearTimeout(timeout);
        script.remove();
        reject(new Error('YouTube player unavailable'));
      }
      window.onYouTubeIframeAPIReady = () => {
        clearTimeout(timeout);
        resolve(window.YT);
      };
      script.src = 'https://www.youtube.com/iframe_api';
      script.addEventListener('error', fail, { once: true });
      document.head.append(script);
    }).catch(error => {
      youtubeReady = undefined;
      throw error;
    });
  }
  return youtubeReady;
}

export function mountNewsVideos(intro) {
  const clips = [...intro.querySelectorAll('[data-hyrox-video]')].map(link => ({
    link,
    figure: link.closest('figure'),
    visible: false,
  }));
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let nextClip = 0;
  let active;
  let interacted = false;

  function stop() {
    if (!active) return;
    const previous = active;
    active = undefined;
    clearTimeout(previous.timer);
    previous.frame.before(previous.clip.link);
    previous.player?.destroy();
    previous.frame.remove();
  }

  function advance(session) {
    if (session !== active || !session.preview) return;
    stop();
    nextClip++;
    sync();
  }

  function start(clip, preview, youtube) {
    stop();
    const frame = document.createElement('iframe');
    frame.title = clip.link.textContent.trim();
    const url = new URL('https://www.youtube-nocookie.com/embed/' + clip.link.dataset.hyroxVideo);
    const params = { playsinline: '1', autoplay: preview ? '0' : '1' };
    if (youtube) Object.assign(params, { enablejsapi: '1', origin: location.origin });
    url.search = new URLSearchParams(params).toString();
    frame.src = url.href;
    frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    frame.allowFullscreen = true;
    const session = { clip, frame, preview };
    active = session;
    clip.link.replaceWith(frame);
    if (!preview) {
      frame.focus();
      return;
    }

    session.timer = setTimeout(() => advance(session), startupTimeout);
    session.player = new youtube.Player(frame, {
      events: {
        onReady(event) {
          if (active !== session) return;
          event.target.mute();
          event.target.playVideo();
        },
        onStateChange(event) {
          if (active !== session) return;
          if (event.data === youtube.PlayerState.PLAYING && !session.playing) {
            session.playing = true;
            clearTimeout(session.timer);
            session.timer = setTimeout(() => advance(session), previewDuration);
          } else if (event.data === youtube.PlayerState.ENDED) {
            advance(session);
          } else if (event.data === youtube.PlayerState.PAUSED && session.playing) {
            // Leave a reader-paused player in place and cancel the automatic sequence.
            clearTimeout(session.timer);
            session.preview = false;
            interacted = true;
          }
        },
        onAutoplayBlocked: () => advance(session),
        onError: () => advance(session),
      },
    });
  }

  let loading = false;
  function sync() {
    if (active && (!active.clip.visible || document.hidden || (active.preview && reducedMotion.matches))) stop();
    const clip = clips[nextClip];
    if (loading || active || interacted || !clip?.visible || document.hidden || reducedMotion.matches) return;
    loading = true;
    loadYouTube().then(youtube => {
      loading = false;
      if (!active && !interacted && clip.visible && !document.hidden && !reducedMotion.matches) {
        start(clip, true, youtube);
      }
    }).catch(() => {
      loading = false;
      interacted = true;
    });
  }

  const visible = new IntersectionObserver(entries => {
    for (const entry of entries) {
      const clip = clips.find(clip => clip.figure === entry.target);
      clip.visible = entry.intersectionRatio >= .55;
    }
    sync();
  }, { threshold: [.55] });
  for (const clip of clips) {
    visible.observe(clip.figure);
    clip.link.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      interacted = true;
      start(clip, false);
    });
  }
  document.addEventListener('visibilitychange', sync);
  reducedMotion.addEventListener('change', sync);
}
