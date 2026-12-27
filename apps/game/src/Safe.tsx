/** If a part of the page breaks while it is drawn, the rest stays, and whoever plays is told and can send a report. */
import { Component, type ReactNode } from 'react';
import { noteError } from './game/clicks.ts';
import { openLeaf } from './game/store.ts';
import { BROKEN } from './words.ts';

export class Safe extends Component<{ children: ReactNode; leaf?: ReactNode }, { broken: boolean }> {
  override state = { broken: false };
  static getDerivedStateFromError(): { broken: boolean } { return { broken: true }; }
  override componentDidCatch(e: unknown): void { noteError(e, true); }
  override render(): ReactNode {
    if (!this.state.broken) return this.props.children;
    return (
      <div className="room broken" role="alert"><p>{BROKEN.page}</p>
        <button type="button" className="verb" onClick={() => this.setState({ broken: false })}>{BROKEN.again}</button>
        <button type="button" className="verb" onClick={() => openLeaf({ kind: 'report' })}>{BROKEN.report}</button>
        {this.props.leaf}
      </div>
    );
  }
}
