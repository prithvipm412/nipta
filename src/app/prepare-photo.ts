import { CHECK_WIDTH, findPhotoProblem, MAX_UPLOAD_BYTES, type PhotoProblem } from "@/lib/photo-check";

const MAX_SIDE = 2600;

function draw(image: ImageBitmap, scale: number) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  const context = canvas.getContext("2d", { willReadFrequently: true })!;
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return { canvas, context };
}

/** Checks the photo on the phone, before any credit is spent, and shrinks it if it's too big to send. */
export async function preparePhoto(file: File): Promise<{ photo: File; problem: PhotoProblem | null }> {
  const image = await createImageBitmap(file);
  const { canvas, context } = draw(image, CHECK_WIDTH / image.width);
  const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
  const grey = new Uint8Array(canvas.width * canvas.height);
  for (let i = 0; i < grey.length; i++) {
    grey[i] = 0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2];
  }
  const problem = findPhotoProblem(grey, canvas.width, canvas.height, Math.min(image.width, image.height));

  const longSide = Math.max(image.width, image.height);
  const sendable = file.type === "image/png" || file.type === "image/jpeg";
  if (sendable && file.size <= MAX_UPLOAD_BYTES && longSide <= MAX_SIDE) return { photo: file, problem };

  const small = draw(image, Math.min(1, MAX_SIDE / longSide)).canvas;
  const blob = await new Promise<Blob | null>((resolve) => small.toBlob(resolve, "image/jpeg", 0.85));
  if (!blob) throw new Error("could not convert the photo");
  return { photo: new File([blob], "letter.jpg", { type: "image/jpeg" }), problem };
}
