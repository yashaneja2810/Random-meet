const BACKGROUNDS = {
  studio: ['#303946', '#101820'],
  sunset: ['#ed9a76', '#563c68'],
  aurora: ['#59b6a2', '#24345c'],
  soft: ['#d7dce2', '#858e9a']
};

let segmentationConstructorPromise;

const loadSegmentationConstructor = () => {
  if (typeof window.SelfieSegmentation === 'function') {
    return Promise.resolve(window.SelfieSegmentation);
  }
  if (segmentationConstructorPromise) return segmentationConstructorPromise;

  segmentationConstructorPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = new URL(
      `${import.meta.env.BASE_URL}mediapipe/selfie_segmentation.js`,
      window.location.origin
    ).toString();
    script.async = true;
    script.onload = () => {
      if (typeof window.SelfieSegmentation === 'function') {
        resolve(window.SelfieSegmentation);
      } else {
        segmentationConstructorPromise = null;
        reject(new Error('MediaPipe segmentation script loaded without its constructor.'));
      }
    };
    script.onerror = () => {
      segmentationConstructorPromise = null;
      reject(new Error('Unable to load the MediaPipe segmentation script.'));
    };
    document.head.appendChild(script);
  });

  return segmentationConstructorPromise;
};

const drawBackground = (context, background, width, height) => {
  if (background.type === 'image' && background.image?.complete) {
    const image = background.image;
    const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight);
    const imageWidth = image.naturalWidth * scale;
    const imageHeight = image.naturalHeight * scale;
    context.drawImage(image, (width - imageWidth) / 2, (height - imageHeight) / 2, imageWidth, imageHeight);
    return;
  }

  const colors = BACKGROUNDS[background.id] || BACKGROUNDS.studio;
  const gradient = context.createLinearGradient(0, 0, width, height);
  gradient.addColorStop(0, colors[0]);
  gradient.addColorStop(1, colors[1]);
  context.fillStyle = gradient;
  context.fillRect(0, 0, width, height);

  const glow = context.createRadialGradient(width * 0.78, height * 0.2, 0, width * 0.78, height * 0.2, width * 0.65);
  glow.addColorStop(0, 'rgba(255,255,255,0.22)');
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  context.fillStyle = glow;
  context.fillRect(0, 0, width, height);
};

const drawCamera = (context, image, width, height, filter) => {
  context.save();
  context.filter = filter;
  context.drawImage(image, 0, 0, width, height);
  context.restore();
};

export const createVideoEffects = async (sourceStream, initialOptions) => {
  if (!HTMLCanvasElement.prototype.captureStream) {
    throw new Error('Your browser does not support live video effects.');
  }

  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.srcObject = sourceStream;
  await video.play();

  const canvas = document.createElement('canvas');
  canvas.width = video.videoWidth || 1280;
  canvas.height = video.videoHeight || 720;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Could not initialize the video effects canvas.');

  const outputStream = canvas.captureStream(24);
  sourceStream.getAudioTracks().forEach((track) => outputStream.addTrack(track));

  let options = initialOptions;
  let segmentation = null;
  let segmentationLoad = null;
  let processingFrame = false;
  let stopped = false;
  let animationFrame = null;

  const drawResults = ({ image, segmentationMask }) => {
    if (stopped) return;
    const { width, height } = canvas;
    drawCamera(context, image, width, height, options.filter);
    if (!options.background) return;
    context.globalCompositeOperation = 'destination-in';
    context.drawImage(segmentationMask, 0, 0, width, height);
    context.globalCompositeOperation = 'destination-over';
    drawBackground(context, options.background, width, height);
    context.globalCompositeOperation = 'source-over';
  };

  const loadSegmentation = async () => {
    if (segmentation) return;
    if (!segmentationLoad) {
      segmentationLoad = (async () => {
        const SelfieSegmentation = await loadSegmentationConstructor();
        const model = new SelfieSegmentation({
          locateFile: (file) => new URL(
            `${import.meta.env.BASE_URL}mediapipe/${file}`,
            window.location.origin
          ).toString()
        });
        model.setOptions({ modelSelection: 1 });
        model.onResults(drawResults);
        try {
          await model.initialize();
          if (stopped) {
            await model.close();
            return;
          }
          segmentation = model;
        } catch (error) {
          await model.close();
          throw error;
        }
      })();
    }
    try {
      await segmentationLoad;
    } catch (error) {
      segmentationLoad = null;
      throw error;
    }
  };

  const render = () => {
    if (stopped) return;
    if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && !processingFrame) {
      if (options.background) {
        if (segmentation) {
          processingFrame = true;
          segmentation.send({ image: video }).catch((error) => {
            console.error('Virtual background frame processing failed:', error);
          }).finally(() => {
            processingFrame = false;
          });
        } else {
          drawCamera(context, video, canvas.width, canvas.height, options.filter);
        }
      } else {
        drawCamera(context, video, canvas.width, canvas.height, options.filter);
      }
    }
    animationFrame = requestAnimationFrame(render);
  };

  if (options.background) await loadSegmentation();
  render();

  return {
    stream: outputStream,
    setOptions: async (nextOptions) => {
      if (nextOptions.background) await loadSegmentation();
      options = nextOptions;
    },
    stop: () => {
      stopped = true;
      if (animationFrame) cancelAnimationFrame(animationFrame);
      video.pause();
      video.srcObject = null;
      outputStream.getTracks().forEach((track) => track.stop());
      if (segmentation) segmentation.close();
    }
  };
};
