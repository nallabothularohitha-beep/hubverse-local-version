import { storage } from "../config/firebase";
import { ref, uploadBytesResumable, getDownloadURL } from "firebase/storage";

/**
 * UploadService
 * Handles file uploads directly to Firebase Storage.
 */
class UploadService {
  /**
   * Internal helper to compress images before upload
   * Reduces size while maintaining 0.8 quality and max width of 1200px
   */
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

          // Max dimension 1200px for web optimization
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

  /**
   * Uploads an image file to Firebase Storage.
   * @param {File} file - The file to upload.
   * @param {string} folder - The folder in storage (default: 'posters').
   * @returns {Promise<string>} - The URL of the uploaded image.
   */
  async uploadImage(file, folder = "posters") {
    if (!file) throw new Error("No file provided");

    try {
      // 🚀 AUTO-OPTIMIZE: Compress if it's an image
      console.log(`⚡ UploadService: Optimizing image... Original size: ${(file.size / 1024).toFixed(1)}KB`);
      const optimizedFile = await this.compressImage(file);
      console.log(`✅ UploadService: Optimization complete. New size: ${(optimizedFile.size / 1024).toFixed(1)}KB`);

      // Create a unique filename
      const fileExtension = optimizedFile.type === 'image/webp' ? 'webp' : (file.name && file.name.includes('.') ? file.name.split('.').pop() : 'jpg');
      const fileName = `${Date.now()}_${crypto.randomUUID()}.${fileExtension}`;
      const storageRef = ref(storage, `${folder}/${fileName}`);

      console.log(`📤 UploadService: Starting upload to ${folder}/${fileName}...`);

      // Start upload
      const uploadTask = uploadBytesResumable(storageRef, optimizedFile, {
        contentType: optimizedFile.type || file.type || 'application/octet-stream'
      });

      return new Promise((resolve, reject) => {
        uploadTask.on(
          "state_changed",
          (snapshot) => {
            const progress = (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
            console.log(`📊 Upload Progress: ${Math.round(progress)}%`);
          },
          (error) => {
            console.error("❌ UploadService: Upload error:", error);
            reject(new Error(`Upload failed: ${error.message}`));
          },
          async () => {
            // Upload completed successfully, get download URL
            const downloadURL = await getDownloadURL(uploadTask.snapshot.ref);
            console.log("✅ UploadService: Upload successful!", downloadURL);
            resolve(downloadURL);
          }
        );
      });
    } catch (error) {
      console.error("❌ UploadService: Service failure:", error);
      throw error;
    }
  }

  /**
   * Uploads a receipt/evidence file (image, PDF, doc) to Firebase Storage.
   * @param {File} file - The file to upload.
   * @param {string} folder - The folder in storage (default: 'event_receipts').
   * @returns {Promise<string>} - The URL of the uploaded receipt.
   */
  async uploadReceipt(file, folder = "event_receipts") {
    if (!file) throw new Error("No file provided");

    try {
      let uploadFile = file;
      let fileExtension = file.name && file.name.includes('.') ? file.name.split('.').pop().toLowerCase() : 'bin';

      // If it is an image (and not GIF), compress and optimize it to webp
      if (file.type && file.type.startsWith('image/') && file.type !== 'image/gif') {
        console.log(`⚡ UploadService: Optimizing receipt image... Original size: ${(file.size / 1024).toFixed(1)}KB`);
        uploadFile = await this.compressImage(file);
        fileExtension = 'webp';
        console.log(`✅ UploadService: Optimization complete. New size: ${(uploadFile.size / 1024).toFixed(1)}KB`);
      }

      const fileName = `${Date.now()}_${crypto.randomUUID()}.${fileExtension}`;
      const storageRef = ref(storage, `${folder}/${fileName}`);

      console.log(`📤 UploadService: Starting receipt upload to ${folder}/${fileName}...`);

      const uploadTask = uploadBytesResumable(storageRef, uploadFile, {
        contentType: uploadFile.type || file.type || 'application/octet-stream'
      });

      return new Promise((resolve, reject) => {
        uploadTask.on(
          "state_changed",
          (snapshot) => {
            const progress = (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
            console.log(`📊 Receipt Upload Progress: ${Math.round(progress)}%`);
          },
          (error) => {
            console.error("❌ UploadService: Receipt upload error:", error);
            reject(new Error(`Receipt upload failed: ${error.message}`));
          },
          async () => {
            const downloadURL = await getDownloadURL(uploadTask.snapshot.ref);
            console.log("✅ UploadService: Receipt upload successful!", downloadURL);
            resolve(downloadURL);
          }
        );
      });
    } catch (error) {
      console.error("❌ UploadService: Receipt upload failure:", error);
      throw error;
    }
  }

  /**
   * Helper to validate image files before upload
   */
  validateImage(file) {
    const validTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
    const maxSize = 10 * 1024 * 1024; // 10MB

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
