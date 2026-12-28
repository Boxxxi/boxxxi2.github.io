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

![The mixer swaps chunks of an Urdu question into Hindi and then English over five steps](images/projects/language-highway/mixer_diagram.webp)

## Result 1: The Bridge Doesn't Help

12 of the 13 bridges scored lower than the direct ramp. For 7 of those, the 95% interval doesn't go above zero. The only bridge above zero, romanized Urdu via romanized Hindi, gained 0.2 points, and its interval includes zero.

![Accuracy of the bridge ramp minus the direct ramp for 13 language pairs](images/projects/language-highway/results_bridge_vs_direct.webp)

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

![Few-shot accuracy in romanized text and in each language's own script](images/projects/language-highway/results_script_gap.webp)

That strength doesn't carry over through a bridge. Bengali in its own script is 32 points easier for the model than romanized Bengali, yet as bridges the two lowered Urdu accuracy by nearly the same amount.

Belebele has no romanized Malayalam or Tamil, so we made both with a rule-based romanizer. Part of the Malayalam gap may come from that.

## Result 3: Writing the Ramp Exposes a Different Failure

In the main runs the model only picks an answer letter. We also let it write out every translation step first, on 100 questions. For Sinhala and romanized Malayalam it often got stuck repeating itself and never reached an answer: up to 28 of 100 answers never finished.

Malayalam in its own script didn't have this problem. The direct ramp finished all 100 answers and got 76 right.

![Correct, wrong and unfinished answers out of 100 when the model writes its own translation steps](images/projects/language-highway/results_generate.webp)

## Result 4: Fine-Tuning Helps, but Not Because of Code-Switching

We also trained small **LoRA** adapters on code-switched text, an approach called code-switching curriculum learning (CSCL). At a learning rate of 2e-4, almost every version got worse. At 2e-5, Urdu gained 1.5 to 3 points.

The control explains the gain. An adapter trained on plain text with no code-switching improved just as much, and the bridge version came last, or tied for last, in all seven pairs.

![Change in few-shot accuracy after fine-tuning, for seven pairs, three training texts and two learning rates](images/projects/language-highway/results_cscl.webp)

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
