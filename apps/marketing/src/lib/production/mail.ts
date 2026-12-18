/** Password-reset mail copy + links. No secrets. Send happens in scripts/send-mf-mail.mjs. */

export const RESET_PATH = '/dataset-store/reset/confirm';
export const RESET_TTL_HOURS = 1;

export function resetConfirmHref(token: string, origin = 'https://myfaceprofile.aikova.co.uk'): string {
  const base = origin.replace(/\/$/, '');
  return `${base}${RESET_PATH}?token=${encodeURIComponent(token)}`;
}

export function resetMailSubject(): string {
  return 'Reset your MyFace password';
}

export function resetMailBody(href: string): string {
  return [
    'Reset your MyFace password.',
    `This link expires in ${RESET_TTL_HOURS} hour.`,
    href,
    '',
    'If you did not ask for this, ignore the email. Your password stays the same.',
  ].join('\n');
}
