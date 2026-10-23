# Third-party components

- ONNX Runtime Web 1.20.1: https://github.com/microsoft/onnxruntime — MIT. The upstream license is included in `licenses/onnxruntime-web.txt` in the built assets.
- OpenCV.js 4.9.0, distributed by @techstark/opencv-js 4.9.0-release.3: https://github.com/TechStark/opencv-js — Apache-2.0. The distribution's license is included in `licenses/opencv.txt`.
- PP-OCRv4 mobile Chinese detection and recognition models and `ppocr_keys_v1.txt`, distributed by @gutenye/ocr-models 1.4.2: https://github.com/gutenye/ocr and https://github.com/PaddlePaddle/PaddleOCR — Apache-2.0 for the models and dictionary. The Apache-2.0 license is included in the built assets.

The models support Chinese and English in one recognition pass. Runtime files,
models and the dictionary are served by OneKVM itself. No runtime CDN is used.
