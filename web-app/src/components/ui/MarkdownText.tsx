import Markdown from 'react-markdown'

/**
 * Markdown written by the Virtual game master. Raw HTML is not rendered,
 * so an answer cannot inject markup. Links open in a new tab.
 */
const BASE =
  'prose max-w-none prose-p:leading-relaxed prose-li:my-0.5 prose-headings:font-display ' +
  'prose-code:rounded prose-code:bg-slate-500/15 prose-code:px-1.5 prose-code:py-0.5 prose-code:font-medium prose-code:before:content-none prose-code:after:content-none ' +
  '[&_blockquote_p]:before:content-none [&_blockquote_p]:after:content-none'

export function MarkdownText({ text, className = '' }: { text: string, className?: string }) {
  return (
    <div className={`${BASE} ${className}`}>
      <Markdown components={{ a: (props) => <a {...props} target="_blank" rel="noopener noreferrer" /> }}>{text}</Markdown>
    </div>
  )
}
