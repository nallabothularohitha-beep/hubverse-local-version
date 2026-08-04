import api from './api';

class UploadService {
  async compressImage(file) {
    if (!file.type.startsWith('image/') || file.type === 'image/gif') return file;

    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = (event) => {
        const img = new Image();
        img.src = event.target.result;
        img.onload = () => {
          const canvas = document.createElement('canvas');
          let width = img.width;
          let height = img.height;
          const MAX_SIZE = 1200;
          if (width > height) {
            if (width > MAX_SIZE) {
              height *= MAX_SIZE / width;
              width = MAX_SIZE;
            }
          } else {
            if (height > MAX_SIZE) {
              width *= MAX_SIZE / height;
              height = MAX_SIZE;
            }
          }
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, width, height);

          canvas.toBlob((blob) => {
            const compressedFile = new File([blob], file.name, {
              type: 'image/webp',
              lastModified: Date.now(),
            });
            resolve(compressedFile);
          }, 'image/webp', 0.8);
        };
      };
    });
  }

  async uploadImage(file) {
    if (!file) throw new Error("No file provided");
    try {
      const optimizedFile = await this.compressImage(file);
      const formData = new FormData();
      formData.append('file', optimizedFile);
      const res = await api.upload('/upload', formData);
      return res.url;
    } catch (error) {
      console.error("❌ UploadService: Service failure:", error);
      throw error;
    }
  }

  async uploadReceipt(file) {
    return this.uploadImage(file);
  }

  validateImage(file) {
    const validTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
    const maxSize = 10 * 1024 * 1024;

    if (!validTypes.includes(file.type)) {
      throw new Error("Invalid file type. Please upload an image (JPG, PNG, WEBP).");
    }
    if (file.size > maxSize) {
      throw new Error("File too large. Max size is 10MB.");
    }
    return true;
  }
}

export default new UploadService();
