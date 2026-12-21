'use client';

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AlertDialog, Button, Modal } from '@heroui/react';

import { ProductForm } from '@/components/products/product-form';
import '@/components/products/product-modal.css';
import { seedExampleProducts } from '@/lib/dev-seed-products';
import { PRODUCTS_STORAGE_KEY } from '@/lib/product-store';
import { getStorageItem, isStorageAvailable } from '@/lib/storage';
import type { Product } from '@/lib/products';

import { ProductsHeader } from '@/components/products/products-header';
import { ProductsTable } from '@/components/products/products-table';

import { useProducts } from '@/hooks/use-products';

import {
  type SortField,
  type SortDirection,
} from '@/lib/product-sort';

export default function ProductsPage() {
  const { products, saveProduct, removeProduct, refreshProducts } = useProducts();
  const [editor, setEditor] = useState<Product | 'new' | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Product | null>(null);
  const [deleteError, setDeleteError] = useState(false);
  const [notice, setNotice] = useState('');
  const actions = useRef<HTMLDivElement>(null);
  const productPage = useRef<HTMLElement>(null);
  const editorBackdrop = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (process.env.NODE_ENV !== 'development') return;

    // A saved empty catalog means the user removed every product.
    const savedProducts = getStorageItem<unknown>(PRODUCTS_STORAGE_KEY, null);
    if (savedProducts !== null || !isStorageAvailable()) return;
    if (seedExampleProducts()) refreshProducts();
  }, [refreshProducts]);

  useLayoutEffect(() => {
    const content = productPage.current?.parentElement;
    const backdrop = editorBackdrop.current;
    if (!editor || !content || !backdrop) return;

    const alignModal = () => {
      const bounds = content.getBoundingClientRect();
      const viewport = window.visualViewport;
      const viewportLeft = viewport?.offsetLeft ?? 0;
      const viewportTop = viewport?.offsetTop ?? 0;
      const viewportRight = viewportLeft + (viewport?.width ?? document.documentElement.clientWidth);
      const viewportBottom = viewportTop + (viewport?.height ?? document.documentElement.clientHeight);
      const left = Math.max(bounds.left, viewportLeft);
      const top = Math.max(bounds.top, viewportTop);
      const width = Math.max(0, Math.min(bounds.right, viewportRight) - left);
      const height = Math.max(0, Math.min(bounds.bottom, viewportBottom) - top);

      // Shade and center within the dashboard content, while the overlay still blocks background clicks.
      backdrop.style.setProperty('--product-modal-left', `${left}px`);
      backdrop.style.setProperty('--product-modal-top', `${top}px`);
      backdrop.style.setProperty('--product-modal-width', `${width}px`);
      backdrop.style.setProperty('--product-modal-height', `${height}px`);
    };

    alignModal();
    const observer = new ResizeObserver(alignModal);
    observer.observe(content);
    window.addEventListener('resize', alignModal);
    window.addEventListener('scroll', alignModal, true);
    window.visualViewport?.addEventListener('resize', alignModal);
    window.visualViewport?.addEventListener('scroll', alignModal);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', alignModal);
      window.removeEventListener('scroll', alignModal, true);
      window.visualViewport?.removeEventListener('resize', alignModal);
      window.visualViewport?.removeEventListener('scroll', alignModal);
    };
  }, [editor]);

  function closeEditor() {
    setEditor(null);
  }

  function confirmDelete() {
    if (!pendingDelete) return;
    if (!removeProduct(pendingDelete.id)) {
      setDeleteError(true);
      return;
    }
    if (typeof editor === 'object' && editor?.id === pendingDelete.id) closeEditor();
    setNotice(`Produto “${pendingDelete.name}” excluído.`);
    setPendingDelete(null);
    requestAnimationFrame(() => actions.current?.focus());
  }

  const [search, setSearch] = useState('');

  const [sortField, setSortField] =
    useState<SortField>('name');

  const [sortDirection, setSortDirection] =
    useState<SortDirection>('asc');

  const filteredProducts = useMemo(() => {
    const normalizedSearch = search
      .trim()
      .toLocaleLowerCase('pt-BR');

    return products.filter((product) =>
      product.name
        .toLocaleLowerCase('pt-BR')
        .includes(normalizedSearch)
    );
  }, [products, search]);

  function handleSort(field: SortField) {
    if (sortField === field) {
      setSortDirection((current) =>
        current === 'asc' ? 'desc' : 'asc'
      );
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
  }

  return (
    <main ref={productPage} className="w-full flex-1 p-6">

      <ProductsHeader
        total={products.length}
        search={search}
        onSearchChange={setSearch}
      />

      <div ref={actions} tabIndex={-1} className="mb-4 flex items-center justify-between gap-3">
        <p role="status" className="text-sm text-gray-700">{notice}</p>
        <Button onPress={() => { setNotice(''); setEditor('new'); }}>Novo produto</Button>
      </div>

      <Modal>
        <Modal.Backdrop ref={editorBackdrop} isOpen={editor !== null} isDismissable
          className="product-modal-backdrop"
          onOpenChange={open => { if (!open) closeEditor(); }}>
          <Modal.Container placement="center" className="product-modal-container">
            <Modal.Dialog aria-labelledby="product-form-title" className="product-modal-dialog">
              {editor && (
                <ProductForm key={editor === 'new' ? 'new' : editor.id}
                  product={editor === 'new' ? undefined : editor}
                  products={products}
                  onCancel={closeEditor}
                  onSave={(input, id) => {
                    const saved = saveProduct(input, id);
                    setNotice(`Produto “${saved.name}” salvo.`);
                    closeEditor();
                  }}
                />
              )}
            </Modal.Dialog>
          </Modal.Container>
        </Modal.Backdrop>
      </Modal>

      <ProductsTable
        products={filteredProducts}
        search={search}
        sortField={sortField}
        sortDirection={sortDirection}
        onSort={handleSort}
        onEdit={product => { setNotice(''); setEditor(product); }}
        onDelete={product => { setNotice(''); setDeleteError(false); setPendingDelete(product); }}
      />

      <AlertDialog>
        <AlertDialog.Backdrop isOpen={pendingDelete !== null} isKeyboardDismissDisabled={false}
          onOpenChange={open => { if (!open) setPendingDelete(null); }}>
          <AlertDialog.Container>
            <AlertDialog.Dialog aria-describedby="delete-product-description">
              <AlertDialog.Header>
                <AlertDialog.Heading>Excluir produto?</AlertDialog.Heading>
              </AlertDialog.Header>
              <AlertDialog.Body>
                <p id="delete-product-description" className="text-[#34345A]">
                  O produto “{pendingDelete?.name}” será removido do catálogo.
                </p>
                {deleteError && (
                  <p role="alert" className="mt-2 text-sm text-red-700">
                    Não foi possível excluir o produto. Tente novamente.
                  </p>
                )}
              </AlertDialog.Body>
              <AlertDialog.Footer>
                <Button variant="secondary" autoFocus onPress={() => setPendingDelete(null)}>Cancelar</Button>
                <Button variant="danger" onPress={confirmDelete}>Excluir produto</Button>
              </AlertDialog.Footer>
            </AlertDialog.Dialog>
          </AlertDialog.Container>
        </AlertDialog.Backdrop>
      </AlertDialog>
    </main>
  );
}
