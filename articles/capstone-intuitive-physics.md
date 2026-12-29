# Intuitive Physics in Humans and Machines

## Introduction

Drop a tennis ball and you expect it to bounce. If it lands and stops dead, you notice at once. People carry these expectations everywhere, and they learned them without a single equation.

My NYU MS capstone asks whether **video models** have picked up something similar. When a model sees a ball behave oddly, does its prediction error jump the way human surprise does? And if it does, is the model reasoning about **how things move**, or just recalling **what usually happens to objects that look like this**?

This is a team project, running since September 2026. This page covers the question and how we test it. The findings aren't included here yet.

## Two Explanations That Look the Same

A model that finds a dead tennis ball surprising could be doing either of two things:

1. **Predicting dynamics.** It has watched the ball fall and works out what should come next.
2. **Leaning on appearance.** It sees fuzzy yellow felt and expects a bounce, whatever the ball has done so far.

Real footage can't easily separate the two, because objects in it nearly always behave the way they look. So we render our own videos, where any object can make any motion.

## The Videos

Each object has one motion that fits it best, and nine that fit it less well. We render every combination in Blender, in ten different scenes.

```viz
{"type": "stats", "title": "A fully crossed set of rendered clips", "items": [
  {"v": "10", "l": "objects"},
  {"v": "10", "l": "motions"},
  {"v": "10", "l": "scenes"},
  {"v": "1,000", "l": "clips, 5 seconds each"}]}
```

```viz
{"type": "pairs", "title": "Every object makes every motion, but one fits it best", "sub": "Lit cells mark each object’s most expected motion.", "rows": [
  "tennis ball", "baseball", "volleyball", "steel ball", "beach ball", "bowling ball", "balloon", "wheel", "brick", "barrel"], "cols": ["bounce", "bat", "net", "swing", "water", "pins", "glide", "roll", "still", "ramp"], "note": "The brick is a ball with a brick texture, so its shape gives nothing away."}
```

Timing is controlled too. In every clip with an event, such as a bounce or a hit, the first lands on frame 12 and the second around frame 33. That lets us stop the video just before something happens and compare the same moment across motions.

```viz
{"type": "strip", "title": "The video pauses just before each event", "sub": "First 48 of 120 frames. Dashed lines mark how much the model gets to see.", "max": 48, "events": [{"at": 12, "label": "event 1 · frame 12"},
  {"at": 33, "label": "event 2 · frame 33"}], "cuts": [{"at": 10, "label": "sees 10"},
  {"at": 30, "label": "sees 30"}]}
```

## Measuring Surprise

A model can't tell us it's surprised, but we can measure how wrong its prediction was.

```viz
{"type": "flow", "title": "Surprise is the gap between the prediction and the real clip", "steps": [
  {"t": "Show", "d": "The model sees the clip up to just before an event"},
  {"t": "Predict", "d": "It predicts what the next frames contain"},
  {"t": "Compare", "d": "We score the prediction against what really happens"},
  {"t": "Rank", "d": "We check whether unexpected pairings score as more surprising"}]}
```

The main model is **V-JEPA 2**, which predicts abstract features of the coming frames and never paints a pixel. We compare it with three others that learn from video in different ways:

```viz
{"type": "orbit", "title": "Four ways to learn from video", "sun": "VIDEO", "items": [
  {"t": "V-JEPA 2", "d": "Predicts features of the missing frames"},
  {"t": "VideoMAE", "d": "Fills in masked pixels"},
  {"t": "Cosmos-Predict1 (4B)", "d": "Predicts video tokens one after another"},
  {"t": "MAGI-1 (4.5B)", "d": "Denoises video chunk by chunk"}]}
```

### The Control That Keeps Us Honest

Some clips are simply harder to predict because more of the picture changes. So every model is compared with a baseline that knows nothing: **copy the last frame and assume nothing moves**. Beating that copy doesn't prove a model understands physics. It only shows the model predicts something beyond a still picture, so we treat it as the minimum before reading anything into its surprise.

## What Comes Next

- **Lookalike objects.** Balls that look the same but behave differently, so appearance can't give the answer away.
- **Human ratings.** People will rate how expected each of the 100 pairings is, replacing the ranking we use now.
- **More physics.** Collisions, support and occlusion.

## Why It Matters

Robots and world models plan by imagining what happens next. If that imagination rests on appearance, it will fail on the first object that doesn't act the way it looks. Rendered clips with one thing changed at a time are a cheap way to find that out early.

## References

1. Assran et al. (2025). V-JEPA 2: Self-Supervised Video Models Enable Understanding, Prediction and Planning. [arXiv:2506.09985](https://arxiv.org/abs/2506.09985).
2. Tong et al. (2022). VideoMAE: Masked Autoencoders are Data-Efficient Learners for Self-Supervised Video Pre-Training. [arXiv:2203.12602](https://arxiv.org/abs/2203.12602).
3. NVIDIA (2025). Cosmos World Foundation Model Platform for Physical AI. [arXiv:2501.03575](https://arxiv.org/abs/2501.03575).
4. Sand AI (2025). MAGI-1: Autoregressive Video Generation at Scale. [arXiv:2505.13211](https://arxiv.org/abs/2505.13211).
