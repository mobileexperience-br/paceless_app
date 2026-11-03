let promptOpen = false;

export function setResumePromptOpen(open: boolean): void {
  promptOpen = open;
}

export function isResumePromptOpen(): boolean {
  return promptOpen;
}
