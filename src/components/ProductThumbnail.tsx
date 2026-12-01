import { useEffect, useRef, useState } from 'react';
import type { Product, ProductColorway } from '../types/product';
import { resolveAssetUrl } from '../data/products';
import { compositeProductPreview, loadImageFromUrl } from '../services/canvasCompositor';

interface ProductThumbnailProps {
  product: Product;
  colorway: ProductColorway;
  width?: number;
  height?: number;
  showPrintArea?: boolean;
  className?: string;
}

export function ProductThumbnail({
  product,
  colorway,
  width = 480,
  height = 576,
  showPrintArea = false,
  className = '',
}: ProductThumbnailProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [canvasUnavailable, setCanvasUnavailable] = useState(false);

  const mockupUrl = resolveAssetUrl(product.mockupPath);

  useEffect(() => {
    let cancelled = false;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      setCanvasUnavailable(true);
      return;
    }

    loadImageFromUrl(mockupUrl)
      .then((mockupImage) => {
        if (cancelled) return;
        compositeProductPreview(ctx, {
          canvasWidth: width,
          canvasHeight: height,
          mockupImage,
          colorwayHex: colorway.hex,
          isDarkColorway: colorway.isDark,
          printArea: product.printArea,
          showPrintArea,
          backgroundHex: '#F4F4F1',
        });
      })
      .catch(() => {
        if (!cancelled) {
          setCanvasUnavailable(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [mockupUrl, colorway.hex, colorway.isDark, product.printArea, width, height, showPrintArea]);

  if (canvasUnavailable) {
    return (
      <div className={`product-thumb-fallback ${className}`}>
        <img src={mockupUrl} alt={`${product.name} in ${colorway.name}`} />
      </div>
    );
  }

  return (
    <canvas
      ref={canvasRef}
      width={width}
      height={height}
      className={`product-thumb-canvas ${className}`}
      aria-label={`${product.name} preview in ${colorway.name}`}
      role="img"
    />
  );
}
