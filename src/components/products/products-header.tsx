type ProductsHeaderProps = {
  total: number;
  search: string;
  onSearchChange: (value: string) => void;
};

export function ProductsHeader({
  total,
  search,
  onSearchChange,
}: ProductsHeaderProps) {
  return (
    <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">
          Produtos
        </h1>

        <p className="text-sm text-gray-500">
          {total}{' '}
          {total === 1
            ? 'produto cadastrado'
            : 'produtos cadastrados'}
        </p>
      </div>

      <input
        type="text"
        placeholder="Buscar por nome..."
        value={search}
        onChange={(event) => onSearchChange(event.target.value)}
        className="w-full rounded-xl border border-gray-300 px-4 py-3 text-sm outline-none transition focus:border-blue-600 focus:ring-2 focus:ring-blue-100 sm:w-80"
      />
    </div>
  );
}