# Wildlife Species Identification from Soundscape Audio: BirdCLEF+ 2026

## Introduction

The Pantanal is the world's largest tropical wetland. Recorders left in the field there capture birds, frogs, insects and mammals around the clock, far more audio than anyone can listen to.

**BirdCLEF+ 2026** is a Kaggle competition that asks which of **234 species** can be heard in each 5-second window of those recordings. This article covers the system our three-person team built as a course project, how we tested it, and which of our numbers I trust.

```viz
{"type": "stats", "title": "The task in numbers", "items": [
  {"v": "234", "l": "species: birds, frogs, insects, mammals and a reptile"},
  {"v": "66", "l": "labelled one-minute soundscapes"},
  {"v": "28", "l": "species with no single-species training clip"},
  {"v": "90 min", "l": "CPU-only limit for inference"}]}
```

## Why It's Hard

- **Two kinds of audio.** Most training clips feature one species up close. The test audio is noisy, continuous and full of overlapping calls.
- **Very few labels.** We trained on the 59 soundscapes where every window is labelled, which gives 708 windows. Most of the 234 species never appear in them.
- **Rare species count as much as common ones.** The metric, macro-averaged ROC-AUC, gives each species equal weight.
- **No GPU at test time.** That rules out large ensembles.

## Our Approach

With so few labels, we didn't train a large audio network from scratch. We started from public Kaggle notebooks built on **Perch v2**, Google's pretrained bird sound model, kept it frozen, and trained small models on top of its output.

```viz
{"type": "flow", "title": "From raw audio to 234 scores per window", "steps": [
  {"t": "Embed", "d": "Frozen Perch v2 turns each 5-second window into 1,536 numbers"},
  {"t": "Read in sequence", "d": "A small state space model looks across all 12 windows in a minute"},
  {"t": "Probe", "d": "Small classifiers cover species with at least five examples"},
  {"t": "Correct", "d": "A second model learns to fix the first pass"},
  {"t": "Blend", "d": "Ranks are averaged with a public sound event detection model"}]}
```

### Reading a Minute as a Sequence

A frog calling in one window is probably still calling in the next. Our main model, LightProtoSSM, uses that: it reads the 12 windows in both directions, and also knows the recording site and the hour of day.

Instead of a standard output layer, it keeps one learned **prototype** per species and scores each window by how close it lands. A learned weight per species then decides how much to trust that score and how much to trust Perch:

```python
# Simplified from the model's forward pass
h = F.normalize(h, dim=-1)                    # one vector per window
p = F.normalize(self.prototypes, dim=-1)      # one vector per species
similarity = h @ p.T * F.softplus(self.proto_temp) + self.class_bias

alpha = torch.sigmoid(self.fusion_alpha)      # learned per species
scores = alpha * similarity + (1 - alpha) * perch_logits
```

### Helping Rare Species

A prototype averaged from two or three examples is mostly noise. For species with 2 to 19 positive windows, we blended pairs of real examples until each had 20, and used those to set the starting prototype. In our tests this made almost no difference.

## What the Scores Show

We used 5-fold cross-validation with whole files held out, so no recording appeared in both training and validation.

```viz
{"type": "bars", "title": "Small models on top of Perch beat Perch alone", "sub": "Macro ROC-AUC on held-out files, without site, time or co-occurrence tables", "series": [{"name": "Macro ROC-AUC", "color": 1}], "max": 1, "digits": 3, "tickDigits": 1, "ticks": [0, 0.2, 0.4, 0.6, 0.8, 1], "rows": [
  {"label": "Perch v2 alone", "v": [0.739]},
  {"label": "Sequence model", "v": [0.838]},
  {"label": "Small classifiers", "v": [0.877]},
  {"label": "Both combined", "v": [0.887]}], "note": "Species with no positive window are left out, as the metric requires."}
```

The simple classifiers did more of the work than the sequence model. Combining the two added about one point.

### The Numbers I Don't Quote

Our logs also hold scores above 0.95. They come from versions that use tables of which species appear at each site, at each hour, and together. We built those tables from **all** the labelled files, including the ones held out for validation, so the validation score had already seen part of the answer. The tables may well help, but these runs can't show by how much.

The same caution applies to the second-pass correction and the final blend, which we only scored on files used for training. A fair test would rebuild every table inside each fold and hold out whole recording sites, not just files.

## What We Built but Didn't Measure

- **Pseudo-labelling:** training again on the model's own confident predictions for unlabelled audio.
- **Dialect clustering:** grouping recordings within a species, in case one prototype blurs together distinct regional calls.

Both are in our code, but we have no recorded result for either, so I make no claim that they help.

## What I'd Do Differently

1. **Build the fair validation first.** We tuned many settings against scores that were too generous.
2. **Hold out recording sites.** The real question is whether the system works at a place it has never heard.
3. **Test one idea at a time,** starting with pseudo-labelling, which past winning teams relied on.

## Team

Abhishek Bakshi, Evan Powell and Kavisca Kuruparanantha.

## References

1. Ghani, B., et al. (2023). "Global birdsong embeddings enable superior transfer learning for bioacoustic classification." Scientific Reports, 13, 22876.
2. Gu, A., & Dao, T. (2023). "Mamba: Linear-Time Sequence Modeling with Selective State Spaces." arXiv:2312.00752.
3. Arrants, T. (2026). "BirdCLEF 2026: Distilled SED public." Kaggle Notebook.
