(function (AG) {
  'use strict';

  /**
   * Converte qualquer arquivo de imagem (da galeria/câmera do celular ou PC)
   * em um Data URI leve e nítido (redimensionando fotos pesadas de celular para máx 1000px),
   * garantindo compatibilidade 100% offline e sincronização rápida entre Celular e Desktop!
   */
  function fileToCompactImageDataUri(file, maxDim = 1000) {
    return new Promise((resolve, reject) => {
      if (!file) return resolve('');

      if (file.type === 'image/svg+xml' || file.name?.toLowerCase().endsWith('.svg')) {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = reject;
        reader.readAsDataURL(file);
        return;
      }

      const reader = new FileReader();
      reader.onload = () => {
        const rawDataUrl = String(reader.result || '');
        const img = new Image();
        img.onload = () => {
          const { width, height } = img;
          if (width <= maxDim && height <= maxDim && file.size <= 220 * 1024) {
            resolve(rawDataUrl);
            return;
          }
          const scale = Math.min(maxDim / width, maxDim / height, 1);
          const targetW = Math.round(width * scale);
          const targetH = Math.round(height * scale);
          const canvas = document.createElement('canvas');
          canvas.width = targetW;
          canvas.height = targetH;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, targetW, targetH);
          const compressed = canvas.toDataURL('image/webp', 0.84);
          resolve(
            compressed.startsWith('data:image/webp')
              ? compressed
              : canvas.toDataURL('image/jpeg', 0.84),
          );
        };
        img.onerror = () => resolve(rawDataUrl);
        img.src = rawDataUrl;
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  Object.assign(AG, { fileToCompactImageDataUri });
})((window.AG = window.AG || {}));
