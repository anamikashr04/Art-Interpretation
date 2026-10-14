import type { Region } from '../types';

interface Props {
  suggestion: Region | null;
  hasExplored: boolean;
  onSelect: (regionId: string) => void;
}

/** One rule-based suggestion at a time. Opens only when selected. */
export function Recommendation({ suggestion, hasExplored, onSelect }: Props) {
  return (
    <div className="panel-section">
      <p className="section-label" id="explore-next-label">
        {hasExplored ? 'Explore next' : 'Start with'}
      </p>
      {suggestion ? (
        <button className="suggestion" aria-describedby="explore-next-label" onClick={() => onSelect(suggestion.id)}>
          <span>{suggestion.title}</span>
          <span className="arrow" aria-hidden="true">
            →
          </span>
        </button>
      ) : (
        <p className="complete">You have looked at every detail in this painting.</p>
      )}
    </div>
  );
}
