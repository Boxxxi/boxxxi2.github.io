# Language-Highway: Can a Related Language Bridge an LLM to English?

## Introduction

Large language models read English far better than Urdu typed in Latin letters. One known fix is **code-switching in-context learning (CSICL)**: show the model a few examples that slide gradually from the weak language into English, then ask the question.

We asked whether that slide works better with a stop on the way, at a related language the model already reads well. Instead of Urdu → English, the examples go Urdu → Hindi → English.

**It doesn't.** Across 13 target and bridge pairs, no bridge clearly beat going straight to English. This article covers how we tested the idea, what we found instead, and what the results can't tell you.

This was a team project with two classmates. The code, configs and full result tables are in the [LanguageHighway repository](https://github.com/NYUMSProjects/LanguageHighway).

## The Setup

Every run answers the same 750 multiple-choice reading questions from **Belebele**, with **Qwen3-8B** as the main model. The data is split by passage, so no passage appears in both the examples and the test.

We compared four ways of prompting:

| Condition | What the model sees before the question |
|-----------|------------------------------------------|
| Zero-shot | Nothing |
| Few-shot | Five examples in the target language |
| Direct ramp | Five steps sliding from the target language to English |
| Bridge ramp | Five steps sliding from the target, through a related language, to English |

The mixed-language text comes from a rule-based mixer. It cuts parallel sentences into short chunks and swaps a growing share of them, so each step of the ramp holds a little more of the next language.

```viz
{"type": "mixer", "title": "One question, moved from Urdu to English in five steps", "sub": "Each chunk is swapped left to right. Coloured by the language it comes from.", "series": [{"name": "Urdu (target)", "color": 1},
  {"name": "Hindi (bridge)", "color": 2},
  {"name": "English", "color": 3}], "rows": [
  {"label": "1 · all Urdu", "chunks": [["Television parr", 1], ["tasweeron ka bardar", 1], ["keon kata hua", 1], ["hota hay?", 1]]},
  {"label": "2 · half Hindi", "chunks": [["Television parr", 1], ["tasveeron ka border", 2], ["keon kata hua", 1], ["hota hai?", 2]]},
  {"label": "3 · all Hindi", "chunks": [["Television par", 2], ["tasveeron ka border", 2], ["kyun kata hua", 2], ["hota hai?", 2]]},
  {"label": "4 · half English", "chunks": [["Television par", 2], ["border of images", 3], ["kyun kata hua", 2], ["television?", 3]]},
  {"label": "5 · all English", "chunks": [["Why is the", 3], ["border of images", 3], ["cut off on", 3], ["television?", 3]]}], "note": "Urdu and Hindi share a word order, so step 2 reads naturally. Hindi and English don’t, so step 4 repeats “television”."}
```

## Result 1: The Bridge Doesn't Help

12 of the 13 bridges scored lower than the direct ramp. For 7 of those, the 95% interval doesn't go above zero. The only bridge above zero, romanized Urdu via romanized Hindi, gained 0.2 points, and its interval includes zero.

```viz
{"type": "interval", "title": "Adding a bridge lowered accuracy in 12 of 13 pairs", "sub": "Bridge ramp minus direct ramp, in points of accuracy, with 95% intervals", "measure": "Difference", "min": -5.2, "max": 1.8, "ticks": [-5, -4, -3, -2, -1, 0, 1], "signed": true, "digits": 1, "axis": "← bridge hurts  ·  bridge helps →", "keys": [{"name": "Interval doesn’t go above zero", "color": 2},
  {"name": "Interval includes gains, or no interval (hollow)", "color": "muted"}], "rows": [
  {"group": "Urdu, romanized", "label": "via Hindi, romanized", "v": 0.2, "lo": -0.9, "hi": 1.4, "clear": false},
  {"group": "Urdu, romanized", "label": "via Bengali, romanized", "v": -1.5, "lo": -2.7, "hi": -0.2, "clear": true},
  {"group": "Urdu, romanized", "label": "via Hindi, Devanagari", "v": -1.6, "lo": -2.9, "hi": -0.2, "clear": true},
  {"group": "Urdu, romanized", "label": "via Bengali, own script", "v": -1.7, "lo": -3.4, "hi": -0.2, "clear": true},
  {"group": "Urdu, romanized", "label": "via Tamil, romanized", "v": -2.2, "lo": -3.7, "hi": -0.8, "clear": true},
  {"group": "Urdu, romanized", "label": "via Tamil, own script", "v": -3.1, "lo": -5.0, "hi": -1.2, "clear": true},
  {"group": "Urdu, own script", "label": "via Bengali, own script", "v": -0.7},
  {"group": "Urdu, own script", "label": "via Hindi, Devanagari", "v": -0.8, "lo": -1.7, "hi": 0, "clear": true},
  {"group": "Assamese", "label": "via Bengali, own script", "v": -1.1, "lo": -2.1, "hi": 0, "clear": true},
  {"group": "Sinhala, romanized", "label": "via Hindi, romanized", "v": -0.8, "lo": -2.1, "hi": 0.6, "clear": false},
  {"group": "Sinhala, romanized", "label": "via Tamil, romanized", "v": -0.9, "lo": -2.2, "hi": 0.3, "clear": false},
  {"group": "Malayalam, own script", "label": "via Tamil, own script", "v": -0.4, "lo": -1.2, "hi": 0.4, "clear": false},
  {"group": "Malayalam, romanized", "label": "via Tamil, romanized", "v": -0.5, "lo": -1.7, "hi": 0.7, "clear": false}]}
```

The simplest baseline did best. Plain few-shot examples in the target language, with no translation at all, beat both ramps on 5 of our 6 targets and used about a third of the prompt.

| Target | Bridge | Few-shot | Direct ramp | Bridge ramp | Bridge minus direct (95% CI) |
|--------|--------|----------|-------------|-------------|------------------------------|
| Urdu (Latin) | Hindi (Latin) | **54.9** | 52.9 | 53.1 | +0.2 (−0.9 to +1.4) |
| Urdu (Latin) | Hindi (Devanagari) | **54.9** | 52.8 | 51.2 | −1.6 (−2.9 to −0.2) |
| Assamese | Bengali | **70.9** | 68.5 | 67.4 | −1.1 (−2.1 to −0.0) |
| Sinhala (Latin) | Hindi (Latin) | 38.3 | **38.7** | 38.0 | −0.8 (−2.1 to +0.6) |
| Malayalam | Tamil | **78.9** | 76.9 | 76.5 | −0.4 (−1.2 to +0.4) |

*Accuracy in percent for 5 of the 13 pairs. The repository has all of them.*

## Result 2: The Script Matters More Than the Language

Qwen3-8B reads Urdu, Bengali, Hindi and Malayalam about equally well in their own scripts, at 78 to 80%. Type the same questions in Latin letters and accuracy falls to between 41% and 70%. Hindi loses only 8 points. Malayalam loses 38.

```viz
{"type": "range", "title": "The same language, typed in Latin letters, is much harder", "sub": "Few-shot accuracy, Qwen3-8B, five examples in the same language", "min": 20, "max": 100, "ticks": [25, 50, 75, 100], "unit": "%", "labels": true, "series": [{"name": "Romanized", "color": 2},
  {"name": "Own script", "color": 1}], "refs": [{"at": 25, "label": "Chance 25%"},
  {"at": 94, "label": "English 94%"}], "rows": [
  {"label": "Malayalam", "v": [41, 79]},
  {"label": "Bengali", "v": [46, 78]},
  {"label": "Urdu", "v": [55, 80]},
  {"label": "Hindi", "v": [70, 78]},
  {"label": "Assamese", "v": [null, 71]},
  {"label": "Odia", "v": [null, 76]},
  {"label": "Sinhala", "v": [38, null]}]}
```

That strength doesn't carry over through a bridge. Bengali in its own script is 32 points easier for the model than romanized Bengali, yet as bridges the two lowered Urdu accuracy by nearly the same amount.

Belebele has no romanized Malayalam or Tamil, so we made both with a rule-based romanizer. Part of the Malayalam gap may come from that.

## Result 3: Writing the Ramp Exposes a Different Failure

In the main runs the model only picks an answer letter. We also let it write out every translation step first, on 100 questions. For Sinhala and romanized Malayalam it often got stuck repeating itself and never reached an answer: up to 28 of 100 answers never finished.

Malayalam in its own script didn't have this problem. The direct ramp finished all 100 answers and got 76 right.

```viz
{"type": "stack", "title": "Writing out the ramp often ends without an answer", "sub": "100 questions per row. The number on the right is how many never finished.", "min": 0, "max": 100, "ticks": [0, 25, 50, 75, 100], "axis": "Questions out of 100", "series": [{"name": "Correct", "color": 1},
  {"name": "Wrong", "color": "muted"},
  {"name": "Never finished", "color": 2, "hatch": true}], "rows": [
  {"group": "Urdu, romanized", "label": "no examples", "v": [60, 38, 2]},
  {"group": "Urdu, romanized", "label": "direct ramp", "v": [57, 43, 0]},
  {"group": "Urdu, romanized", "label": "via Tamil, romanized", "v": [57, 40, 3]},
  {"group": "Urdu, romanized", "label": "via Hindi, romanized", "v": [55, 41, 4]},
  {"group": "Urdu, romanized", "label": "via Tamil, own script", "v": [43, 37, 20]},
  {"group": "Sinhala, romanized", "label": "no examples", "v": [30, 70, 0]},
  {"group": "Sinhala, romanized", "label": "direct ramp", "v": [19, 53, 28]},
  {"group": "Sinhala, romanized", "label": "via Hindi, romanized", "v": [27, 55, 18]},
  {"group": "Sinhala, romanized", "label": "via Tamil, romanized", "v": [26, 57, 17]},
  {"group": "Malayalam, romanized", "label": "no examples", "v": [40, 60, 0]},
  {"group": "Malayalam, romanized", "label": "direct ramp", "v": [26, 50, 24]},
  {"group": "Malayalam, romanized", "label": "via Tamil, romanized", "v": [23, 51, 26]}]}
```

## Result 4: Fine-Tuning Helps, but Not Because of Code-Switching

We also trained small **LoRA** adapters on code-switched text, an approach called code-switching curriculum learning (CSCL). At a learning rate of 2e-4, almost every version got worse. At 2e-5, Urdu gained 1.5 to 3 points.

The control explains the gain. An adapter trained on plain text with no code-switching improved just as much, and the bridge version came last, or tied for last, in all seven pairs.

```viz
{"type": "range", "title": "A gentler learning rate helps, with or without code-switching", "sub": "Change in few-shot accuracy from the untrained model, in points", "signed": true, "digits": 1, "min": -10, "max": 4, "ticks": [-8, -6, -4, -2, 0, 2, 4], "series": [{"name": "Bridge curriculum", "color": 2},
  {"name": "Direct curriculum", "color": 1},
  {"name": "Control, no code-switching", "color": "muted"}], "panels": [{"name": "Learning rate 2e-4", "rows": [
  {"label": "Urdu via Hindi", "v": [-6.2, -8.6, -4.2]},
  {"label": "Urdu via Tamil, own script", "v": [-4.3, -9.0, -4.4]},
  {"label": "Urdu via Tamil", "v": [-5.3, -8.9, -5.0]},
  {"label": "Sinhala via Hindi", "v": [-2.1, -2.7, -2.7]},
  {"label": "Sinhala via Tamil", "v": [-3.0, -2.2, -2.0]},
  {"label": "Malayalam via Tamil", "v": [-0.1, -3.6, -1.7]},
  {"label": "Malayalam via Tamil, own script", "v": [-2.9, -3.4, -5.0]}]},
  {"name": "Learning rate 2e-5", "rows": [
  {"label": "Urdu via Hindi", "v": [2.1, 2.8, 2.9]},
  {"label": "Urdu via Tamil, own script", "v": [1.9, 2.6, 3.0]},
  {"label": "Urdu via Tamil", "v": [1.5, 2.7, 2.9]},
  {"label": "Sinhala via Hindi", "v": [-0.3, 1.3, 0.5]},
  {"label": "Sinhala via Tamil", "v": [-0.6, 1.1, 0.5]},
  {"label": "Malayalam via Tamil", "v": [0.7, 1.6, 1.1]},
  {"label": "Malayalam via Tamil, own script", "v": [0, 0, 0.1]}]}], "note": "Scripts are romanized unless marked. The Urdu via Hindi values are read off the project’s original chart."}
```

## What These Results Can't Tell You

- They come from **one model family and one benchmark**.
- A bridge in another script also makes the prompt much longer, so the two effects can't be separated here.
- When the model only picks a letter, it never writes a translation, which is less than the full CSICL method.
- The fine-tuning runs use one training seed on 60 passages, so gaps of a point or two are within noise.

## Conclusion

A related language the model reads well sounds like a natural stepping stone, but in our tests the extra stop cost prompt length and bought no accuracy. If you're prompting a model in a language it reads poorly, try plain few-shot examples in that language first, and use its own script if you can.

## References

1. Yoo et al. (2025). Code-switching in-context learning (CSICL). [arXiv:2510.05678](https://arxiv.org/abs/2510.05678).
2. Yoo et al. (2025). Code-switching curriculum learning (CSCL). [arXiv:2411.02460](https://arxiv.org/abs/2411.02460).
3. Bandarkar et al. (2024). The Belebele Benchmark. [arXiv:2308.16884](https://arxiv.org/abs/2308.16884).
4. [Qwen3-8B](https://huggingface.co/Qwen/Qwen3-8B) on Hugging Face.
