# SignSpeak: Real-Time Assistive Sign Interpreter

## Overview

SignSpeak is a browser-based prototype that recognizes a focused set of ASL word signs through a webcam and turns them into simple assistive phrases with text-to-speech output.

The public app experience is the current two-hand TCN model interface. The deployment URL loads this experience directly:

https://malik-muhammad-hamza.github.io/signspeak/

## Features

- Real-time webcam input
- MediaPipe hand landmark detection
- Two-hand landmark sequence input: `[32, 126]`
- TensorFlow.js TCN gesture recognition
- Stability-gated word commits
- Correction buttons for known confused signs
- Basic sentence formation
- Text-to-speech output
- Delete, Clear, and Speak controls
- Supported signs modal
- Fully client-side deployment

## Supported Signs

The deployed app intentionally hides/removes unstable labels from the public demo. Some experimental labels were excluded from the public demo vocabulary to keep recognition behavior stable. The app remains a limited-vocabulary prototype, not a full ASL translator.

```text
HELLO
YES
NO
HELP
PLEASE
SORRY
GOOD
STOP
WATER
I / ME
YOU
WANT
FOOD / EAT
MORE
BATHROOM
HOME
WHERE
```

## How It Works

1. Webcam captures the user's hands.
2. MediaPipe Hands detects up to two hands.
3. Landmarks are normalized into `[left_hand_63, right_hand_63]`.
4. A 32-frame buffer is passed to the TensorFlow.js TCN model.
5. Stable predictions commit words into the sentence.
6. Known ambiguous predictions can be corrected manually.
7. The browser Web Speech API speaks the generated phrase.

## Model Assets

The browser model is served from:

```text
public/v2/model/
  model.json
  label_map.json
  group1-shard*.bin
```

Expected deployed paths:

```text
/signspeak/v2/model/model.json
/signspeak/v2/model/label_map.json
```

For root deployments such as Vercel:

```text
/v2/model/model.json
/v2/model/label_map.json
```

## Run Locally

```bash
npm install
npm run dev
```

With the GitHub Pages base path, the local app is available at:

```text
http://localhost:5173/signspeak/
```

Legacy version query parameters are ignored and normalized to the same SignSpeak experience.

## Build

```bash
npm run build
```

## Deployment

`vite.config.js` currently uses the GitHub Pages base path:

```js
base: "/signspeak/"
```

For Vercel root deployment, use a root base path build configuration before deploying.

## Limitations

- Prototype only.
- Supports a limited trained vocabulary, not full ASL.
- Recognition depends on lighting, camera quality, framing, hand angle, and signer variation.
- Some visually similar signs may require manual correction.
- Body or face-contact signs can be harder because the model uses hand landmarks only.
- Text-to-speech pronunciation depends on browser and system voice support.

## Team Members

- Muhammad Hamza - Group Leader - 2K23-815
- Ahmad Fazeel - 2K23-850
- Ramish Ali - 2K23-811
- Abdul Munim - 2K23-836

## Department

Department of Computer Information Technology

## Institute

Government College of Technology Bahawalpur
