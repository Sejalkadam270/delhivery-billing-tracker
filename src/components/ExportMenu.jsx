import { useState } from "react";

/** One "Export" button that opens a small format menu. `items` = [{ label, run }]. */
export default function ExportMenu({ items, label }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="export-menu">
      <button className="primary" onClick={() => setOpen(!open)}>
        <span aria-hidden="true">＋</span> {label || `Export (${items.map((i) => i.label).join(", ")})`}
      </button>
      {open && (
        <>
          <div className="backdrop" onClick={() => setOpen(false)} />
          <ul className="menu">
            {items.map((i) => (
              <li key={i.label}>
                <button
                  onClick={() => {
                    setOpen(false);
                    i.run();
                  }}
                >
                  {i.label}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
