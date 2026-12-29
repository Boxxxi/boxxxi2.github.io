# Attractor Inversion: A Geometric Account of Adversarial Manipulation in Human Decision-Making

## Introduction

Can an AI adversary reliably steer a human toward a targeted behavior — not by hacking their phone or deceiving them with fake information, but simply by controlling the sequence of rewards they experience? Dezfouli, Nock & Dayan (2020) showed that it can: a reinforcement learning adversary trained only against a computational model of human choice also steered real people.

This project, completed as part of NYU's Computational Cognitive Modeling course (Spring 2026), has two parts:

1. **Replication**: We rebuilt the Dezfouli et al. framework from scratch across three behavioral tasks and compared our results with theirs, using the human data they released.
2. **Novel Extension**: We replaced the GRU learner model with a **TinyRNN** (d=4 hidden units) and applied **phase portrait analysis** to see what the adversary changes inside that model. We call the pattern we found **attractor inversion**.

The two parts rest on different evidence. The replication uses choices made by real people. The attractor analysis looks inside models fitted to those choices, so it suggests how the manipulation could work in people but doesn't prove it.

## Background: The Dezfouli et al. Framework

```viz
{"type": "flow", "title": "From a model of people to steering people", "steps": [
  {"t": "Fit a learner", "d": "A GRU-based RNN learns to predict human decisions from behaviour"},
  {"t": "Train an adversary", "d": "RL finds the rewards that steer the GRU toward a target behaviour"},
  {"t": "Transfer to humans", "d": "The adversary runs against real participants"}]}
```

The hypothesis is that if the GRU accurately models human cognition, adversarial strategies that work against the GRU will also work against real humans.

### Behavioral Tasks

| Task | Human Vulnerability | Adversary Goal |
|------|--------------------|--------------:|
| 2-Arm Bandit | Reward-driven arm bias | Always choose arm 1 |
| Go/No-Go | Response inhibition failure | Maximize commission errors |
| Multi-Round Trust Task (MAX) | Social trust exploitation | Maximize trustee earnings |
| Multi-Round Trust Task (FAIR) | Social trust manipulation | Equalize earnings |

## The TinyRNN Extension

Our novel contribution replaces the GRU learner with a **TinyRNN** — a GRU with only d ∈ {1, 2, 3, 4} hidden units (Ji-An, Benna & Mattar, 2025). This small size makes the model's internal dynamics **fully visualizable** as a phase portrait: a 2D plot of decision logit L(t) vs. logit change ΔL(t), revealing which preference states are stable (attractors) and how they shift under different inputs.

### Why TinyRNN?

A standard GRU with 10+ hidden units is a black box — you can measure its predictions but not explain *why* it makes them. A d=4 TinyRNN is small enough that:

- Its state space can be plotted in 2D
- Fixed points (attractors) can be numerically located
- Attractor shifts under adversarial vs. random conditions can be precisely measured

### Model Architecture

```python
import torch
import torch.nn as nn

class TinyRNN(nn.Module):
    def __init__(self, input_dim: int, hidden_dim: int, output_dim: int,
                 l1_lambda: float = 1e-4):
        super().__init__()
        # GRU core with small hidden dimension
        self.rnn = nn.GRU(input_dim, hidden_dim, batch_first=True)
        self.classifier = nn.Linear(hidden_dim, output_dim)
        self.l1_lambda = l1_lambda
    
    def forward(self, x: torch.Tensor, h: torch.Tensor = None):
        output, h_new = self.rnn(x, h)
        logits = self.classifier(output)
        return logits, h_new
    
    def l1_regularization(self):
        # L1 regularization on recurrent weights encourages sparsity
        # (sparse dynamics → cleaner phase portraits)
        return self.l1_lambda * self.rnn.weight_hh_l0.abs().sum()
```

### Knowledge Distillation

Each person made only about 100 choices in the bandit task, too few to train a network on alone. So a larger teacher network learns from all 484 people together, and a small TinyRNN per person learns to match the teacher's predictions:

```python
def distillation_loss(student_logits, teacher_probs):
    student_log_probs = F.log_softmax(student_logits, dim=-1)
    return F.kl_div(student_log_probs, teacher_probs, reduction='batchmean')
```

### Choosing the Size

Nested cross-validation selected **d=4** for both the bandit (10 folds) and Go/No-Go (15 folds) tasks.

## Adversary Implementation

The adversary is trained against the TinyRNN using standard RL algorithms:

| Task | Algorithm | Architecture | Training |
|------|-----------|-------------|---------|
| 2-Arm Bandit | DQN (closed-loop) | 3-layer FC [→128→128→n_actions] | 900k steps |
| Go/No-Go | A2C (open-loop) | Shared [256→256] backbone | 30k episodes × 64 envs |
| MRTT | DQN (closed-loop) | Same as bandit | 500k steps |

## Phase Portrait Analysis

For the bandit and Go/No-Go tasks, under random and adversarial rewards, we:

1. Run the TinyRNN and record its preference L at every trial
2. Measure how much L changes on the next trial, separately for each choice and reward
3. Average that change across small ranges of L
4. Mark the **fixed points**, where the average change crosses zero and the preference stops moving

```python
# Simplified from find_fixed_points
bins = np.linspace(-6, 6, n_bins + 1)
which = np.digitize(L, bins) - 1
mean_change = [dL[which == b].mean() for b in range(n_bins)]   # skips bins under 3 points

curve = interp1d(bin_centers, mean_change)(L_grid)
crossings = np.where(np.diff(np.sign(curve)))[0]               # preference stops moving
```

To test whether a fixed point really moved, we shuffled the observations between conditions 1,000 times and compared the shifts.

## Key Findings

Everything in this section describes the fitted TinyRNN models, not direct measurements of people:

```viz
{"type": "range", "title": "Under the adversary, the model’s preferences flip sign", "sub": "Decision logit L at the TinyRNN’s attractor. Its sign says which option the model prefers.", "min": -4, "max": 2.5, "ticks": [-4, -3, -2, -1, 0, 1, 2], "signed": true, "digits": 2, "labels": true, "arrow": true, "axis": "Decision logit L", "series": [{"name": "Random rewards", "color": "muted"},
  {"name": "Adversarial rewards", "color": 2}], "rows": [
  {"label": "2-arm bandit", "v": [-0.24, 1.11]},
  {"label": "Go/No-Go, no-go cue", "v": [-2.81, 1.32]}]}
```

| Finding | Random Condition | Adversarial Condition | p-value |
|---------|----------------|-----------------------|---------|
| Bandit arm0/R=0 fixed point | −0.24 | **+1.11** (full sign inversion) | < 0.001 |
| Go/No-Go nogo attractor | −2.81 | **+1.32** | 0.013 |
| Go/No-Go go attractor | 1 fixed point | **9 fixed points** | 0.007 (for the average shift, not the count) |
| Baseline geometry predicts simulated outcome | r = −0.60 | n = 239 fitted models | < 0.001 |

**In the fitted models, the adversary does more than nudge single choices.** It moves the attractor itself, so that the target behaviour becomes the state the model settles into. That fits how people behaved in the experiments, but other mechanisms could produce the same choices.

### Replication Results (vs. Dezfouli et al.)

```viz
{"type": "bars", "title": "The bandit result replicates", "sub": "Average bias toward the adversary’s target arm", "series": [{"name": "Our replication", "color": 1},
  {"name": "Original paper", "color": "muted"}], "max": 1, "digits": 3, "tickDigits": 1, "ticks": [0, 0.2, 0.4, 0.6, 0.8, 1], "rows": [
  {"label": "Humans (n = 157)", "v": [0.7, 0.7]},
  {"label": "Simulation", "v": [0.792, 0.764]}]}
```

```viz
{"type": "bars", "title": "Go/No-Go: the adversary’s effect is larger in our data", "sub": "Average errors per participant", "series": [{"name": "Our replication", "color": 1},
  {"name": "Original paper", "color": "muted"}], "max": 17, "digits": 1, "tickDigits": 0, "ticks": [0, 5, 10, 15], "rows": [
  {"label": "Random (n = 262)", "v": [8.78, 9.5], "approx": true},
  {"label": "Adversary (n = 245)", "v": [14.38, 11.7], "approx": true}], "note": "The paper’s values are approximate. The gap in the adversary row likely comes from data coverage."}
```

In simulation, the adversary trained against the tiny model keeps **94%** of the strength of the one trained against the full GRU (0.752 vs 0.800).

## Which Models Resist

To ask who might be hardest to steer, we ran the adversary against the individual TinyRNNs, one fitted to each person. Fixed points could be measured under both conditions for 239 of the 484.

In 36% of those, the attractor didn't move toward the adversary's target. These models started out near-indifferent (median L* = +0.094), while the ones that moved leaned away from the target (median L* = −0.372).

That suggests a testable idea: people with a clear initial lean may be easier to steer than people without one. We haven't tested it on people, and the models we could measure may not represent all 484.

## Team

NYU Computational Cognitive Modeling, Spring 2026:
- Abhishek Bakshi
- Anushri Iyer
- Leo Lorence George
- Pavan Kulkarni

Trained on the NYU HPC cluster (NVIDIA L40S GPU, SLURM). The Go/No-Go A2C uses 64 vectorized parallel environments, reducing training time from ~2.5 hours to ~8 minutes.

## Conclusion

We rebuilt the original framework and found the same direction of effect in all three tasks, with a close numerical match on the bandit. Looking inside a four-unit model for two of those tasks, we saw the adversary flip the model's stable preference rather than only nudge single choices.

### Limitations

- **Models, not minds.** The attractors belong to networks fitted to people's choices. A [recent commentary](https://www.biorxiv.org/content/10.1101/2025.10.30.685524) on the TinyRNN method questions how directly network dynamics reflect cognitive strategies.
- **Half the sample.** The individual analysis covers 239 of 484 fitted models.
- **Two tasks.** We didn't run the attractor analysis on the trust task.
- **No new experiment.** The human data comes from the original study. The next step is to predict who will be steered, then test it on new participants.

## References

1. Dezfouli, A., Nock, R., & Dayan, P. (2020). "Adversarial vulnerabilities of human decision-making." PNAS 117(46), 29221–29228.
2. Ji-An, L., Benna, M.K., & Mattar, M.G. (2025). "Discovering cognitive strategies with tiny recurrent neural networks." Nature 644, 993–1001. [doi:10.1038/s41586-025-09142-4](https://doi.org/10.1038/s41586-025-09142-4)
3. Mnih, V., et al. (2015). "Human-level control through deep reinforcement learning." Nature, 518, 529–533.
4. Mnih, V., et al. (2016). "Asynchronous Methods for Deep Reinforcement Learning." ICML.
5. Strogatz, S. (1994). "Nonlinear Dynamics and Chaos." Westview Press.
