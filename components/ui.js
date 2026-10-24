// مكوّنات واجهة صغيرة مشتركة بين الصفحات

export function PageHeader({ title, description, children }) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
      <div>
        <h1 className="text-xl font-bold">{title}</h1>
        {description && <p className="mt-1 text-sm text-gray-500">{description}</p>}
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </div>
  );
}

export function Badge({ className = "", children }) {
  return <span className={`badge ${className}`}>{children}</span>;
}

// يعرض حالة من الحالات المعرّفة في lib/constants.js
export function StatusBadge({ map, value }) {
  const item = map[value];
  if (!item) return <Badge className="bg-gray-100 text-gray-600">{value}</Badge>;
  return <Badge className={item.color}>{item.label}</Badge>;
}

export function EmptyState({ children }) {
  return <p className="py-10 text-center text-sm text-gray-500">{children}</p>;
}

export function Alert({ type = "info", children }) {
  const styles = {
    info: "bg-blue-50 text-blue-800 border-blue-200",
    success: "bg-green-50 text-green-800 border-green-200",
    warning: "bg-yellow-50 text-yellow-800 border-yellow-200",
    error: "bg-red-50 text-red-800 border-red-200",
  };
  return (
    <div className={`rounded-lg border p-3 text-sm ${styles[type]}`} role="alert">
      {children}
    </div>
  );
}

export function FieldError({ errors, name }) {
  const message = errors?.[name];
  if (!message) return null;
  return <p className="mt-1 text-xs text-red-600">{message}</p>;
}

// يعرض نتيجة العملية التي ترجعها Server Actions
export function FormMessage({ state }) {
  if (!state) return null;
  if (state.error) return <Alert type="error">{state.error}</Alert>;
  if (state.message) return <Alert type="success">{state.message}</Alert>;
  return null;
}

export function formatDate(date) {
  if (!date) return "—";
  return new Date(date).toLocaleDateString("en-GB");
}

export function formatNumber(value) {
  if (value === null || value === undefined) return "—";
  return Number(value).toLocaleString("en-US", { maximumFractionDigits: 3 });
}
