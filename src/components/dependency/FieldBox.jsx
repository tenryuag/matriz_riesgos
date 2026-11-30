import PropTypes from "prop-types";

// Caja de un campo dentro de una fila de captura. La caja se estira a todo el
// alto de la fila, así las de un mismo renglón miden lo mismo aunque una
// tenga más texto; el control va dentro, sin borde propio y alineado arriba.
// Un clic en el espacio que sobra pone el cursor en el campo.
//
// La celda que la contiene debe ser `flex flex-col` (la caja es `flex-1`) y la
// fila no debe alinear sus celdas arriba (`items-start`).
export const FIELD_BOX_CLASS = "flex-1 rounded-xl glass cursor-text focus-within:border-accent";

// Para el control que va dentro de la caja (textarea o input).
export const FIELD_INNER_CLASS =
  "block w-full bg-transparent p-2.5 text-sm text-foreground outline-none placeholder:text-[color:var(--foreground-muted)] placeholder:opacity-60";

export default function FieldBox({ children, className = "" }) {
  return (
    // El clic solo acerca el cursor: con teclado se llega al campo directamente.
    <div
      className={`${FIELD_BOX_CLASS} ${className}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) e.currentTarget.querySelector("textarea, input")?.focus();
      }}
    >
      {children}
    </div>
  );
}

FieldBox.propTypes = {
  children: PropTypes.node.isRequired,
  className: PropTypes.string,
};
