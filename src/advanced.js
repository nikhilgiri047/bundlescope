'use strict';

// Bundle Analysis Advanced Features
// Bundle entropy, dependency graph, tree shaking potential

// Calculate bundle entropy (Shannon entropy)
function calculateBundleEntropy(sizes) {
  const total = sizes.reduce((a, b) => a + b, 0);
  if (total === 0) return 0;
  
  const probabilities = sizes.map(s => s / total);
  let entropy = 0;
  
  probabilities.forEach(p => {
    if (p > 0) {
      entropy -= p * Math.log2(p);
    }
  });
  
  return Math.round(entropy * 100) / 100;
}

// Dependency graph builder
function buildDependencyGraph(modules) {
  const graph = {};
  
  modules.forEach(mod => {
    graph[mod.name] = {
      size: mod.size || 0,
      dependencies: mod.dependencies || [],
      exports: mod.exports || [],
      type: mod.type || 'unknown'
    };
  });
  
  // Calculate in-degree and out-degree
  const degrees = {};
  Object.keys(graph).forEach(name => {
    const mod = graph[name];
    degrees[name] = {
      in: mod.dependencies.length,
      out: mod.exports.length
    };
  });
  
  return { graph, degrees };
}

// Tree shaking potential analysis
function analyzeTreeShaking(graph, degrees) {
  const potential = {};
  
  Object.keys(graph).forEach(name => {
    const mod = graph[name];
    // Pure functions and side-effect-free code can be tree-shaken
    const purityScore = mod.purity !== undefined ? mod.purity : 0.5; // Default 50%
    const unusedExports = mod.exports.filter(exp => !exp.used);
    
    potential[name] = {
      shakeableBytes: mod.size * purityScore,
      unusedExports: unusedExports.length,
      shakeScore: Math.round((purityScore * 100) * 100) / 100
    };
  });
  
  return potential;
}

// Size reduction prediction
function predictSizeReduction(currentSize, targetRatio = 0.3) {
  const targetSize = currentSize * targetRatio;
  const reduction = currentSize - targetSize;
  const percentage = (reduction / currentSize) * 100;
  
  return {
    currentSize,
    targetSize: Math.round(targetSize),
    reduction: Math.round(reduction),
    percentage: Math.round(percentage * 100) / 100
  };
}

// Bundle profiling report
function generateBundleReport(modules, stats) {
  const graph = buildDependencyGraph(modules);
  const entropy = calculateBundleEntropy(modules.map(m => m.size || 0));
  const degrees = graph.degrees;
  const treeShake = analyzeTreeShaking(graph.graph, degrees);
  const sizePred = predictSizeReduction(stats.totalSize);
  
  return {
    entropy,
    totalModules: modules.length,
    totalSize: stats.totalSize,
    treeShakingPotential: treeShake,
    sizeReduction: sizePred,
    dependencyMetrics: {
      avgDependencies: Object.values(degrees).reduce((a, b) => a + b.in, 0) / Object.keys(degrees).length,
      avgExports: Object.values(degrees).reduce((a, b) => a + b.out, 0) / Object.keys(degrees).length
    }
  };
}

export { calculateBundleEntropy, buildDependencyGraph, analyzeTreeShaking, predictSizeReduction, generateBundleReport };