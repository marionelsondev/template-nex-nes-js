import { messages, toHtml, toText } from './messages.js';

describe('messages', () => {
  const invitation = messages.invitation(
    '<img src=x onerror=alert(1)>',
    `A&B "Ltda" 'x'`,
    'https://app.example/invite#"><script>',
  );

  it('escapes in the HTML whatever a person wrote', () => {
    const html = toHtml(invitation);
    expect(html).not.toMatch(/<img|<script|onerror=alert\(1\)>/);
    expect(html).toContain('&#60;img src=x onerror=alert(1)&#62;');
    expect(html).toContain('A&#38;B &#34;Ltda&#34; &#39;x&#39;');
    expect(html).toContain('href="https://app.example/invite#&#34;&#62;&#60;script&#62;"');
  });

  it('keeps the text version as it was written', () => {
    expect(toText(invitation)).toContain('Ver convite: https://app.example/invite#"><script>');
    expect(toText(messages.confirmEmail('012345'))).toMatch(/^012345\n/);
  });
});
