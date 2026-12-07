export interface ImageFitFillResult {
  scannedNodes: number;
  totalImageFills: number;
  updatedNodes: number;
  updatedFills: number;
  alreadyFillCount: number;
}

function toFillImagePaint(paint: ImagePaint): ImagePaint {
  const nextPaint: ImagePaint = {
    type: 'IMAGE',
    scaleMode: 'FILL',
    imageHash: paint.imageHash,
    visible: paint.visible,
    opacity: paint.opacity,
    blendMode: paint.blendMode,
    ...(paint.filters ? { filters: { ...paint.filters } } : {}),
    ...(typeof paint.rotation === 'number' ? { rotation: paint.rotation } : {}),
  };
  return nextPaint;
}

export function setSelectedImagesToFill(): ImageFitFillResult {
  const selection = figma.currentPage.selection;
  const visitedIds = new Set<string>();
  const queue: SceneNode[] = [...selection];

  let scannedNodes = 0;
  let totalImageFills = 0;
  let updatedNodes = 0;
  let updatedFills = 0;
  let alreadyFillCount = 0;

  while (queue.length > 0) {
    const node = queue.shift()!;
    if (!node || visitedIds.has(node.id)) continue;
    visitedIds.add(node.id);
    scannedNodes += 1;

    if ('fills' in node) {
      try {
        const rawFills = (node as GeometryMixin).fills;
        if (rawFills !== figma.mixed && Array.isArray(rawFills) && rawFills.length > 0) {
          let nodeModified = false;
          let nodeUpdatedFillCount = 0;

          const nextFills: Paint[] = rawFills.map((paint) => {
            if (paint.type !== 'IMAGE') return paint;
            totalImageFills += 1;
            if (paint.scaleMode === 'FILL') {
              alreadyFillCount += 1;
              return paint;
            }
            nodeModified = true;
            nodeUpdatedFillCount += 1;
            return toFillImagePaint(paint);
          });

          if (nodeModified) {
            (node as GeometryMixin).fills = nextFills;
            updatedNodes += 1;
            updatedFills += nodeUpdatedFillCount;
          }
        }
      } catch (err) {
        console.warn(`[ImageFitFill] Could not update fills on "${node.name}":`, err);
      }
    }

    if ('children' in node && Array.isArray(node.children)) {
      for (let i = 0; i < node.children.length; i += 1) {
        queue.push(node.children[i]);
      }
    }
  }

  return {
    scannedNodes,
    totalImageFills,
    updatedNodes,
    updatedFills,
    alreadyFillCount,
  };
}
