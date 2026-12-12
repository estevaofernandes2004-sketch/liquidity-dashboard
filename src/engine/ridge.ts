// Ridge on the logit of the target, as ml_v4.fit_ridge with scikit-learn's Ridge(alpha, fit_intercept=True):
//  1. inputs standardised with the training rows: mean, and standard deviation with ddof = 0 (0 replaced by 1);
//  2. scikit-learn then centres the standardised inputs and the target on their training means, solves
//     (XcᵀXc + αI) w = Xcᵀ yc (Cholesky), and sets intercept = ȳ − x̄·w;
//  3. target = logit(clip(y, 0.01, 0.99)); forecasts are converted back with the logistic function.

export const CLIP: [number, number] = [0.01, 0.99];

export const logit = (y: number): number => {
  const v = Math.min(Math.max(y, CLIP[0]), CLIP[1]);
  return Math.log(v / (1 - v));
};
export const expit = (z: number): number => 1 / (1 + Math.exp(-z));

export interface RidgeFit {
  mu: number[];
  sd: number[];
  coef: number[]; // on the standardised inputs
  intercept: number;
  predict: (X: number[][]) => number[]; // 0–1 scale
}

function choleskySolve(A: number[][], b: number[]): number[] {
  const n = b.length;
  const L: number[][] = A.map(() => new Array<number>(n).fill(0));
  const a = (i: number, j: number) => A[i]![j]!;
  const l = (i: number, j: number) => L[i]![j]!;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j <= i; j++) {
      let s = a(i, j);
      for (let k = 0; k < j; k++) s -= l(i, k) * l(j, k);
      if (i === j) {
        if (s <= 0) throw new Error("matrix not positive definite");
        L[i]![i] = Math.sqrt(s);
      } else L[i]![j] = s / l(j, j);
    }
  }
  const z = new Array<number>(n).fill(0);
  for (let i = 0; i < n; i++) {
    let s = b[i]!;
    for (let k = 0; k < i; k++) s -= l(i, k) * z[k]!;
    z[i] = s / l(i, i);
  }
  const x = new Array<number>(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    let s = z[i]!;
    for (let k = i + 1; k < n; k++) s -= l(k, i) * x[k]!;
    x[i] = s / l(i, i);
  }
  return x;
}

export function fitRidge(X: number[][], y01: number[], alpha: number): RidgeFit {
  const n = X.length;
  const p = X[0]!.length;
  const x = (i: number, j: number) => X[i]![j]!;
  const mu = new Array<number>(p).fill(0);
  const sd = new Array<number>(p).fill(0);
  for (let j = 0; j < p; j++) {
    let s = 0;
    for (let i = 0; i < n; i++) s += x(i, j);
    mu[j] = s / n;
    let v = 0;
    for (let i = 0; i < n; i++) v += (x(i, j) - mu[j]!) ** 2;
    sd[j] = Math.sqrt(v / n) || 1; // a constant input: sd 0 replaced by 1
  }
  const Z = X.map((row) => row.map((v, j) => (v - mu[j]!) / sd[j]!));
  const y = y01.map(logit);
  // scikit-learn's centring (_preprocess_data)
  const xOff = new Array<number>(p).fill(0);
  for (let j = 0; j < p; j++) {
    let s = 0;
    for (let i = 0; i < n; i++) s += Z[i]![j]!;
    xOff[j] = s / n;
  }
  let yOff = 0;
  for (const v of y) yOff += v;
  yOff /= n;
  const A: number[][] = Array.from({ length: p }, () => new Array<number>(p).fill(0));
  const b = new Array<number>(p).fill(0);
  for (let i = 0; i < n; i++) {
    const zc = Z[i]!.map((v, j) => v - xOff[j]!);
    const yc = y[i]! - yOff;
    for (let j = 0; j < p; j++) {
      b[j] = b[j]! + zc[j]! * yc;
      const Aj = A[j]!;
      for (let k = 0; k <= j; k++) Aj[k] = Aj[k]! + zc[j]! * zc[k]!;
    }
  }
  for (let j = 0; j < p; j++) {
    for (let k = 0; k < j; k++) A[k]![j] = A[j]![k]!;
    A[j]![j] = A[j]![j]! + alpha;
  }
  const coef = choleskySolve(A, b);
  let intercept = yOff;
  for (let j = 0; j < p; j++) intercept -= xOff[j]! * coef[j]!;
  const predict = (Xn: number[][]) =>
    Xn.map((row) => {
      let z = intercept;
      for (let j = 0; j < p; j++) z += ((row[j]! - mu[j]!) / sd[j]!) * coef[j]!;
      return expit(z);
    });
  return { mu, sd, coef, intercept, predict };
}
