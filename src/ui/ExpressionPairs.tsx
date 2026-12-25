import { useEffect, useRef } from 'react';
import type { ExpressionPair } from '../session/types.ts';

export function ExpressionPairs({ pairs }: { pairs: ExpressionPair[] }) {
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = listRef.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [pairs]);

  return (
    <aside className="pairs-panel card">
      <div className="pairs-head">
        <h3>Expression Pairs</h3>
        <span className="count-pill">{pairs.length}</span>
      </div>
      <p className="pairs-sub">你的原句 → 老师的自然说法</p>
      <div ref={listRef} className="pairs-list">
        {pairs.map((pair, index) => (
          <div key={index} className="pair-item">
            <div className="pair-before">{pair.learner}</div>
            <div className="pair-arrow">↓</div>
            <div className="pair-after">{pair.teacher}</div>
          </div>
        ))}
      </div>
      {pairs.length === 0 ? (
        <div className="pairs-empty">老师重述过你的句子后，会在这里自动并列记录。</div>
      ) : null}
    </aside>
  );
}
