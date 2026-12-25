import { DiagramDocument } from '../types/diagram';

const SOCIAL_INFLUENCE_SOURCE = `mindmap
  root((Social Influence Analysis))
    > A computational research framework examining how opinions, attitudes, and behaviors spread and stabilize across interconnected social networks.
    @Domain: Network Science & Computational Social Science
    @Scope: Static Opinion Equilibrium, Temporal Exposure, and Viral Diffusion
    @Primary Methodologies: Graph Theory, Markov Processes, Submodular Optimization
    Example 1 - Public Attitudes
      > Investigates how targeted interventions shift equilibrium public sentiment when individuals repeatedly update beliefs from neighbors and stubborn anchors.
      @Problem Name: Opinion Dynamics and Opinion Maximization
      @Core Goal: Shift public sentiment toward a desired target posture
      @Relevant Models: DeGroot Linear Averaging, Friedkin-Johnsen Model, Bounded Confidence
      @Key Papers: DeGroot (1974) · Friedkin & Johnsen (1990) · Gionis et al. (2013)
      @Evaluation Metric: Sum of equilibrium opinions under budget constraint k
      #opinion-dynamics #equilibrium #social-graphs
      Problem Name
        Opinion Dynamics and Opinion Maximization
          > Formulates belief formation as an iterative averaging process over weighted directed edges.
      Core Goal
        Shift public sentiment
          @Constraint: Fixed campaign budget or capped persuasion effort
      Inputs
        Social Network Graph
          @Notation: G = (V, E, W)
        Initial Opinion Vector
          @Notation: z in [0, 1]^n
        Susceptibility Parameters
          @Role: Controls balance between innate belief and peer pressure
      Outputs
        Optimal Target Strategy
        Equilibrium Public Opinion
      Relevant Models
        {{Friedkin-Johnsen Model}}
          > Extends DeGroot averaging by preserving each actor's stubborn innate opinion z_i.
          @Equation: x(t+1) = (I - A) z + A W x(t)
        {{DeGroot Consensus}}
          > Pure iterative belief pooling leading to consensus under strong connectivity.
        {{Hegselmann-Krause}}
          > Bounded-confidence dynamics where agents only listen to similar viewpoints.
    Example 2 - Long-Term Popularity
      > Models delayed and repeated exposure effects that shape public memory, political approval, or cultural staying power over extended horizons.
      @Problem Name: Temporal and Long-Term Social Influence
      @Core Goal: Forecast delayed attitude shifts and sustained popularity
      @Relevant Models: Hawkes Point Processes, Temporal Graph Networks, Decay Kernels
      @Key Papers: Zajonc (1968) · Hovland & Weiss (1951) · Leskovec et al. (2009)
      #temporal #psychology #forecasting
      Problem Name
        Temporal and Long-Term Social Influence
      Psychological Basis
        Mere-Exposure Effect
          > Repeated passive encounters increase familiarity and positive affect over time.
          @Reference: [Zajonc (1968)](https://en.wikipedia.org/wiki/Mere-exposure_effect)
        Sleeper Effect
          > Persuasive impact grows over time as the discounting cue fades faster than the message.
          @Reference: [Hovland & Weiss (1951)](https://en.wikipedia.org/wiki/Sleeper_effect)
      Inputs
        Temporal Dynamic Graph
          @Structure: Sequence of timestamped interaction snapshots G(t)
        Historical Viral Exposure Logs
          @Fields: User ID, Content ID, Exposure Timestamp, Channel
      Outputs
        Future Attitude or Voting Probability
        Long-Horizon Retention Curve
    Example 3 - Product Marketing
      > Identifies a constrained set of initial adopters whose cascades maximize total expected product adoption across a weighted social network.
      @Problem Name: Influence Maximization and Viral Marketing
      @Core Goal: Maximize expected adoption spread from k seed nodes
      @Relevant Models: Independent Cascade (IC), Linear Threshold (LT), Reverse Influence Sampling
      @Key Papers: Kempe, Kleinberg & Tardos (2003) · Borgs et al. (2014) · Tang et al. (2015)
      @Complexity: NP-hard; (1 - 1/e) greedy approximation via submodularity
      #viral-marketing #submodular #cascades
      Problem Name
        Influence Maximization and Viral Marketing
      Inputs
        Weighted Social Graph
          @Edge Weight: Pairwise propagation probability p(u, v)
        Diffusion Model
          {{Independent Cascade}}
            > Each activated node gets a single chance to activate each neighbor.
          {{Linear Threshold}}
            > A node activates once weighted active neighbor sum exceeds its threshold.
      Outputs
        Optimal Seed Set
        Expected Influence Spread
          @Guarantee: (1 - 1/e) under monotone submodular objective
    Relevant Keywords
      > Core search vocabulary spanning sociology, algorithms, and network economics.
      #glossary
      Mathematical Foundations
        Submodular Optimization
        Spectral Graph Theory
        Markov Chain Convergence
        Reverse Reachable Sets
      Behavioral & Social Concepts
        Echo Chambers
        Opinion Polarization
        Stubbornness & Susceptibility
        Cascade Virality
      Algorithmic Paradigms
        Greedy Hill Climbing
        CELF Lazy Evaluation
        Temporal Graph Neural Networks
`;

const TRANSFORMER_SOURCE = `mindmap
  root((Transformer Architecture))
    > Sequence-to-sequence architecture replacing recurrence with parallel multi-head self-attention and positional representations.
    @Seminal Paper: [Attention Is All You Need (2017)](https://arxiv.org/abs/1706.03762)
    @Primary Strength: Constant-path-length token interactions and full training parallelism
    Input Representation
      > Converts discrete tokens into continuous geometry enriched with sequence order.
      Token Embeddings
        @Scale: Multiplied by sqrt(d_model)
      Positional Encoding
        Sinusoidal Functions
          > Fixed geometric waves encoding relative offsets via linear projections.
        Rotary Embeddings (RoPE)
          > Applies complex rotation matrices directly to queries and keys.
          @Adopted In: Llama, Mistral, Gemma, PaLM families
    Core Attention Block
      > Computes dynamic relevance weights between every pair of positions in a sequence.
      @Formula: softmax((Q K^T) / sqrt(d_k)) V
      Scaled Dot-Product Attention
        @Why Scale: Prevents vanishing softmax gradients at large head dimension d_k
      Multi-Head Projection
        > Parallel subspaces capture syntax, coreference, and long-range semantics simultaneously.
      KV Cache Optimization
        > Stores past keys and values during autoregressive decoding to avoid recomputation.
    Feed-Forward & Stability
      SwiGLU / GeGLU MLP
        @Expansion: Typically 2.6x to 4x hidden dimension
      Residual Connections
        > Preserves direct gradient highways across dozens of stacked layers.
      Normalization
        Pre-RMSNorm
          > Stabilizes deep transformer training with lower overhead than LayerNorm.
    Training & Scaling
      Optimization
        AdamW Optimizer
        Cosine Learning Rate Decay
        Warmup Scheduling
      Efficiency Techniques
        FlashAttention
          > IO-aware tiled attention kernel avoiding full N x N HBM materialization.
        Mixture of Experts (MoE)
          > Routes each token to a sparse subset of specialized feed-forward experts.
`;

const SYSTEMS_DESIGN_SOURCE = `mindmap
  root((Distributed Systems))
    > Reference map covering consistency guarantees, storage primitives, coordination protocols, and fault tolerance.
    @Focus: Production Backend & Data Infrastructure
    Consistency & Coordination
      Consensus Algorithms
        Raft
          > Understandable leader-based replicated log protocol.
          @Used By: etcd, CockroachDB, TiKV
        Paxos
          > Quorum-based consensus across unreliable asynchronous nodes.
      CAP & PACELC Trade-offs
        CP Systems
          @Goal: Prioritize consistency over availability during partitions
        AP Systems
          @Goal: Remain available under partition with eventual reconciliation
    Storage Engines
      Log-Structured Merge Trees
        @Write Profile: Fast sequential appends with background compaction
        @Examples: RocksDB, Cassandra, LevelDB
      B+ Trees
        @Read Profile: Balanced in-place page lookups and range scans
        @Examples: PostgreSQL, InnoDB, SQLite
    Resilience Patterns
      Circuit Breaker
        > Stops cascading failures by short-circuiting degraded downstream calls.
      Backpressure & Rate Limiting
        Token Bucket
        Sliding Window Counter
      Idempotency Keys
        > Ensures safely retryable mutation requests under uncertain networks.
    Observability
      Structured Logging
      Distributed Tracing
        @Standard: OpenTelemetry (W3C Trace Context)
      SLO & Error Budgets
`;

const PURE_MERMAID_SOURCE = `mindmap
  root((Knowledge Exploration))
    Literature Review
      Screening Criteria
        Inclusion Rules
        Exclusion Rules
      Synthesis Matrix
        Themes
        Open Gaps
    Experiment Design
      Hypothesis
      Variables
        Independent
        Dependent
        Controlled
      Baselines
    Analysis & Writing
      Statistical Tests
      Visualizations
      Peer Feedback
`;

export const BUILT_IN_DIAGRAMS: DiagramDocument[] = [
  {
    id: 'social-influence-analysis',
    title: 'Social Influence Analysis',
    category: 'Research',
    description: 'Opinion dynamics, temporal influence, and viral marketing framework with structured academic properties.',
    source: SOCIAL_INFLUENCE_SOURCE,
    defaultLayout: 'mindmap',
    defaultExpandDepth: 2,
    updatedAt: 1766690000000,
    isBuiltIn: true,
  },
  {
    id: 'transformer-architecture',
    title: 'Transformer Architecture',
    category: 'Machine Learning',
    description: 'Core components of modern sequence models from RoPE embeddings through FlashAttention and MoE routing.',
    source: TRANSFORMER_SOURCE,
    defaultLayout: 'tree',
    defaultExpandDepth: 2,
    updatedAt: 1766680000000,
    isBuiltIn: true,
  },
  {
    id: 'distributed-systems',
    title: 'Distributed Systems',
    category: 'Engineering',
    description: 'Practical reference covering consensus, LSM vs. B+ tree storage engines, resilience, and observability.',
    source: SYSTEMS_DESIGN_SOURCE,
    defaultLayout: 'mindmap',
    defaultExpandDepth: 2,
    updatedAt: 1766670000000,
    isBuiltIn: true,
  },
  {
    id: 'mermaid-minimal-demo',
    title: 'Research Workflow (Plain Mermaid)',
    category: 'Template',
    description: 'Zero-annotation standard Mermaid mindmap demonstrating effortless compatibility.',
    source: PURE_MERMAID_SOURCE,
    defaultLayout: 'topdown',
    defaultExpandDepth: 3,
    updatedAt: 1766660000000,
    isBuiltIn: true,
  },
];

export const NEW_DIAGRAM_TEMPLATE = `mindmap
  root((New Research Topic))
    > Add a concise summary describing what this diagram explores.
    @Author: Your Name
    Core Concept A
      > Click any node on the canvas to inspect or edit its details.
      @Key Idea: Progressive disclosure keeps large diagrams legible
      Sub-topic 1
      Sub-topic 2
    Core Concept B
      Key Question
      Supporting Evidence
    References
      Primary Paper or Source
`;
