import Icon from "./Icon.jsx";

// One-click demo orders. Each fills the order builder and sends it,
// so you can show every path of the system in a minute.
const SCENARIOS = [
  {
    label: "Normal order",
    hint: "Confirmed",
    tone: "ok",
    values: { customerName: "Nimali Perera", paymentMode: "SIMULATED_APPROVED", items: [{ productId: "P100", quantity: 2 }] },
  },
  {
    label: "Multi-item cart",
    hint: "Confirmed",
    tone: "ok",
    values: {
      customerName: "Dilan Jayasuriya",
      paymentMode: "SIMULATED_APPROVED",
      items: [
        { productId: "P100", quantity: 2 },
        { productId: "P101", quantity: 3 },
        { productId: "P102", quantity: 1 },
      ],
    },
  },
  {
    label: "Out of stock",
    hint: "Rejected by worker",
    tone: "no",
    values: { customerName: "Kasun Silva", paymentMode: "SIMULATED_APPROVED", items: [{ productId: "P103", quantity: 3 }] },
  },
  {
    label: "Declined payment",
    hint: "Rejected by worker",
    tone: "no",
    values: { customerName: "Ayesha Fernando", paymentMode: "SIMULATED_DECLINED", items: [{ productId: "P101", quantity: 1 }] },
  },
  {
    label: "Invalid input",
    hint: "400 from the API",
    tone: "warn",
    values: { customerName: "", paymentMode: "SIMULATED_APPROVED", items: [{ productId: "P100", quantity: 0 }] },
  },
];

// onPick is given by OrderBuilder: it fills the builder and sends the order
export default function DemoScenarios({ onPick, disabled }) {
  return (
    <div className="scenarios">
      <p className="eyebrow"><Icon name="bolt" size={14} /> Quick scenarios</p>
      <div className="scenario-row">
        {SCENARIOS.map((s) => (
          <button
            key={s.label}
            type="button"
            className={`chip chip-${s.tone}`}
            disabled={disabled}
            onClick={() => onPick(s.values)}
            title={`Expected result: ${s.hint}`}
          >
            <span className="chip-dot" />
            {s.label}
          </button>
        ))}
      </div>
    </div>
  );
}