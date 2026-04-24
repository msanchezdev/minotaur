import pc from "picocolors";

export const s = {
  bold: pc.bold,
  dim: pc.dim,
  section: (v: string) => pc.bold(pc.white(v)),
  heading: (v: string) => pc.bold(pc.yellow(v)),
  name: pc.cyan,
  type: pc.cyan,
  attrCount: (v: string) => pc.green(v),
  relCount: (v: string) => pc.yellow(v),
  error: pc.red,
};
