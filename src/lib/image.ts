const MAX_FILE_SIZE = 2 * 1024 * 1024;
const MAX_DIMENSION = 512;

const ALLOWED_TYPES = [
  'image/png',
  'image/jpeg',
  'image/webp',
];

export async function resizeImage(
  file: File,
): Promise<string> {
  if (!ALLOWED_TYPES.includes(file.type)) {
    throw new Error(
      'Envie uma imagem PNG, JPG ou WebP.',
    );
  }

  if (file.size > MAX_FILE_SIZE) {
    throw new Error(
      'A imagem deve ter no máximo 2 MB.',
    );
  }

  const objectUrl = URL.createObjectURL(file);

  try {
    const image = new Image();
    image.src = objectUrl;

    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();

      image.onerror = () => {
        reject(
          new Error('Não foi possível ler a imagem.'),
        );
      };
    });

    const scale = Math.min(
      1,
      MAX_DIMENSION /
        Math.max(image.width, image.height),
    );

    const canvas = document.createElement('canvas');

    canvas.width = Math.max(
      1,
      Math.round(image.width * scale),
    );

    canvas.height = Math.max(
      1,
      Math.round(image.height * scale),
    );

    const context = canvas.getContext('2d');

    if (!context) {
      throw new Error(
        'Não foi possível processar a imagem.',
      );
    }

    context.drawImage(
      image,
      0,
      0,
      canvas.width,
      canvas.height,
    );

    const blob = await new Promise<Blob>(
      (resolve, reject) => {
        canvas.toBlob(
          (result) => {
            if (result) {
              resolve(result);
            } else {
              reject(
                new Error(
                  'Não foi possível converter a imagem.',
                ),
              );
            }
          },
          'image/webp',
          0.85,
        );
      },
    );

    return await new Promise<string>(
      (resolve, reject) => {
        const reader = new FileReader();

        reader.onload = () => {
          if (typeof reader.result === 'string') {
            resolve(reader.result);
          } else {
            reject(
              new Error(
                'Não foi possível ler a imagem processada.',
              ),
            );
          }
        };

        reader.onerror = () => {
          reject(
            new Error(
              'Não foi possível ler a imagem processada.',
            ),
          );
        };

        reader.readAsDataURL(blob);
      },
    );
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}