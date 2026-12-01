export const authRedirectUrl = 'https://paceless.pages.dev/conta-confirmada/';

export function parseAuthParams(url: string): URLSearchParams {
  const [beforeHash, hash = ''] = url.split('#');
  const query = beforeHash?.split('?')[1] ?? '';
  return new URLSearchParams(`${query}&${hash}`);
}
