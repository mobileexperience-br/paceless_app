let promptOpen = false;
let resuming = false;

export function setResumePromptOpen(open: boolean): void {
  promptOpen = open;
}

export function isResumePromptOpen(): boolean {
  return promptOpen;
}

export function setResuming(value: boolean): void {
  resuming = value;
}

export function isResuming(): boolean {
  return resuming;
}
