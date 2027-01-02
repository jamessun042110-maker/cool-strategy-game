/** Figures are set in the plain letter, because in Vollkorn a one looks like a capital I. */
import { Fragment } from 'react';

export function Num({ text }: { text: string }) {
  return <>{text.split(/(\d[\d,.]*\d|\d)/).map((t, i) => (i % 2 ? <span key={i} className="num">{t}</span> : <Fragment key={i}>{t}</Fragment>))}</>;
}
