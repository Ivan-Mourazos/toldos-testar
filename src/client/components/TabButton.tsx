import React from 'react';

// El contador solo ocupa sitio cuando hay algo: reservado a cero dejaba un
// hueco raro tras «Pedidos». El separador se lee como «Pedidos · N».
export function TabButton({ active, disabled = false, label, count, onClick }: {
  active: boolean;
  disabled?: boolean;
  label: string;
  count?: number;
  onClick: () => void;
}) {
  return (
    <button className="pestana" aria-current={active ? 'page' : undefined} type="button" disabled={disabled} onClick={onClick}>
      {label}
      {count ? (
        <span className="pestana-cuenta">
          <span className="sr-only"> · </span>
          <span className="pestana-contador">{count}</span>
        </span>
      ) : null}
    </button>
  );
}
