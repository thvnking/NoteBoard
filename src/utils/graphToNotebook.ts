import type {
  CanvasEdge,
  CanvasNode,
  GroupFrameData,
  HeadingNodeData,
  ImageCardData,
  NotebookAST,
  NotebookBlockAST,
  NotebookTocItem,
  StickyNoteData,
  TextBlockData,
} from '../types/canvas';

interface NodeRect {
  x: number;
  y: number;
  width: number;
  height: number;
  cx: number;
  cy: number;
  area: number;
}

const DEFAULT_DIMENSIONS: Record<CanvasNode['type'], { width: number; height: number }> = {
  headingNode: { width: 320, height: 100 },
  textBlock: { width: 310, height: 150 },
  stickyNote: { width: 260, height: 165 },
  imageCard: { width: 310, height: 280 },
  groupFrame: { width: 560, height: 380 },
};

function getNodeRect(node: CanvasNode): NodeRect {
  const defaults = DEFAULT_DIMENSIONS[node.type] ?? { width: 280, height: 150 };
  const styleWidth =
    typeof node.style?.width === 'number' ? node.style.width : undefined;
  const styleHeight =
    typeof node.style?.height === 'number' ? node.style.height : undefined;

  const width =
    node.measured?.width ?? node.width ?? styleWidth ?? defaults.width;
  const height =
    node.measured?.height ?? node.height ?? styleHeight ?? defaults.height;

  return {
    x: node.position.x,
    y: node.position.y,
    width,
    height,
    cx: node.position.x + width / 2,
    cy: node.position.y + height / 2,
    area: width * height,
  };
}

function compareBySpatialOrder(a: CanvasNode, b: CanvasNode): number {
  const dy = a.position.y - b.position.y;
  if (Math.abs(dy) > 12) return dy;
  return a.position.x - b.position.x;
}

function slugifyAnchor(text: string, fallbackIndex: number): string {
  const slug = text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-');
  return slug || `section-${fallbackIndex}`;
}

function getNodeShortTitle(node: CanvasNode): string {
  switch (node.type) {
    case 'headingNode':
      return (node.data as HeadingNodeData).title?.trim() || 'Chương mới';
    case 'textBlock': {
      const d = node.data as TextBlockData;
      return d.title?.trim() || d.content?.slice(0, 60).trim() || 'Khối văn bản';
    }
    case 'stickyNote': {
      const d = node.data as StickyNoteData;
      return d.content?.slice(0, 60).trim() || 'Ghi chú';
    }
    case 'imageCard': {
      const d = node.data as ImageCardData;
      return d.caption?.trim() || d.fileName || 'Hình ảnh minh họa';
    }
    case 'groupFrame':
      return (node.data as GroupFrameData).title?.trim() || 'Nhóm ý tưởng';
  }
}

export function compileGraphToNotebook(
  nodes: CanvasNode[],
  edges: CanvasEdge[],
  projectTitle: string
): NotebookAST {
  const startTime = performance.now();

  const nodeMap = new Map<string, CanvasNode>(nodes.map((n) => [n.id, n]));
  const rectMap = new Map<string, NodeRect>(
    nodes.map((n) => [n.id, getNodeRect(n)])
  );

  // Filter valid edges (both endpoints exist, no self-loops)
  const validEdges = edges.filter(
    (e) => nodeMap.has(e.source) && nodeMap.has(e.target) && e.source !== e.target
  );

  // Build adjacency and degree maps
  const outgoingMap = new Map<string, CanvasEdge[]>();
  const inDegreeMap = new Map<string, number>();
  const outDegreeMap = new Map<string, number>();

  for (const node of nodes) {
    outgoingMap.set(node.id, []);
    inDegreeMap.set(node.id, 0);
    outDegreeMap.set(node.id, 0);
  }

  for (const edge of validEdges) {
    outgoingMap.get(edge.source)?.push(edge);
    inDegreeMap.set(edge.target, (inDegreeMap.get(edge.target) ?? 0) + 1);
    outDegreeMap.set(edge.source, (outDegreeMap.get(edge.source) ?? 0) + 1);
  }

  // Sort outgoing edges spatially by target node (Top -> Bottom, Left -> Right)
  for (const [sourceId, list] of outgoingMap.entries()) {
    list.sort((e1, e2) => {
      const n1 = nodeMap.get(e1.target)!;
      const n2 = nodeMap.get(e2.target)!;
      return compareBySpatialOrder(n1, n2);
    });
    outgoingMap.set(sourceId, list);
  }

  /* ==========================================================================
     BƯỚC 3: GOM NHÓM KHÔNG GIAN (SPATIAL GROUPING)
     Xác định các GroupFrame và các node có tâm nằm bên trong GroupFrame
     ========================================================================== */
  const groupNodes = nodes
    .filter((n): n is Extract<CanvasNode, { type: 'groupFrame' }> => n.type === 'groupFrame')
    .sort(compareBySpatialOrder);

  const nonGroupNodes = nodes.filter((n) => n.type !== 'groupFrame');
  const nodeToGroupMap = new Map<string, string>();
  const groupMembersMap = new Map<string, CanvasNode[]>();

  for (const g of groupNodes) {
    groupMembersMap.set(g.id, []);
  }

  for (const node of nonGroupNodes) {
    const nRect = rectMap.get(node.id)!;
    let bestGroup: { id: string; area: number } | null = null;

    for (const g of groupNodes) {
      const gRect = rectMap.get(g.id)!;
      const isInside =
        nRect.cx >= gRect.x &&
        nRect.cx <= gRect.x + gRect.width &&
        nRect.cy >= gRect.y &&
        nRect.cy <= gRect.y + gRect.height;

      if (isInside) {
        if (!bestGroup || gRect.area < bestGroup.area) {
          bestGroup = { id: g.id, area: gRect.area };
        }
      }
    }

    if (bestGroup) {
      nodeToGroupMap.set(node.id, bestGroup.id);
      groupMembersMap.get(bestGroup.id)?.push(node);
    }
  }

  for (const [gId, members] of groupMembersMap.entries()) {
    members.sort(compareBySpatialOrder);
    groupMembersMap.set(gId, members);
  }

  /* ==========================================================================
     BƯỚC 1 & 2: ROOT DETECTION + DFS TRAVERSAL (CÓ KIỂM SOÁT CHU TRÌNH)
     ========================================================================== */
  const blocks: NotebookBlockAST[] = [];
  const toc: NotebookTocItem[] = [];
  const visited = new Set<string>();
  const nodeAnchorMap = new Map<string, string>();
  let blockCounter = 0;

  const nextId = (prefix: string) => `${prefix}-${++blockCounter}`;

  const registerAnchor = (nodeId: string, level: 1 | 2, text: string): string => {
    const anchor = slugifyAnchor(text, toc.length + 1);
    const uniqueAnchor = toc.some((t) => t.id === anchor)
      ? `${anchor}-${toc.length + 1}`
      : anchor;
    toc.push({ id: uniqueAnchor, level, text });
    nodeAnchorMap.set(nodeId, uniqueAnchor);
    return uniqueAnchor;
  };

  const emitNodeAtDepth = (
    node: CanvasNode,
    depth: number,
    edgeLabel?: string
  ) => {
    const cleanLabel = edgeLabel?.trim() || undefined;

    // Depth 0 -> Chương (H1 hoặc H2)
    if (depth === 0) {
      if (node.type === 'headingNode') {
        const d = node.data as HeadingNodeData;
        const level: 1 | 2 = d.level === 'h2' ? 2 : 1;
        const title = d.title?.trim() || 'Chương chưa đặt tên';
        const anchorId = registerAnchor(node.id, level, title);
        blocks.push({
          id: nextId('blk'),
          sourceNodeId: node.id,
          kind: 'heading',
          headingLevel: level,
          anchorId,
          text: title,
          edgeLabel: cleanLabel,
          indentLevel: 0,
        });
        if (d.subtitle?.trim()) {
          blocks.push({
            id: nextId('blk'),
            sourceNodeId: node.id,
            kind: 'paragraph',
            text: d.subtitle.trim(),
            indentLevel: 0,
          });
        }
        return;
      }

      if (node.type === 'textBlock') {
        const d = node.data as TextBlockData;
        const title = d.title?.trim() || 'Chủ đề chính';
        const anchorId = registerAnchor(node.id, 1, title);
        blocks.push({
          id: nextId('blk'),
          sourceNodeId: node.id,
          kind: 'heading',
          headingLevel: 1,
          anchorId,
          text: title,
          edgeLabel: cleanLabel,
          indentLevel: 0,
        });
        if (d.content?.trim()) {
          blocks.push({
            id: nextId('blk'),
            sourceNodeId: node.id,
            kind: 'paragraph',
            text: d.content.trim(),
            indentLevel: 0,
          });
        }
        return;
      }

      // StickyNote hoặc ImageCard đóng vai trò Root (inDegree === 0)
      const rootTitle = getNodeShortTitle(node);
      const anchorId = registerAnchor(node.id, 2, rootTitle);
      blocks.push({
        id: nextId('blk'),
        sourceNodeId: node.id,
        kind: 'heading',
        headingLevel: 2,
        anchorId,
        text: rootTitle,
        edgeLabel: cleanLabel,
        indentLevel: 0,
      });
      // Emit full body if sticky/image
      if (node.type === 'imageCard') {
        const img = node.data as ImageCardData;
        blocks.push({
          id: nextId('blk'),
          sourceNodeId: node.id,
          kind: 'image',
          text: img.caption || '',
          imageUrl: img.imageUrl,
          imageCaption: img.caption,
          indentLevel: 0,
        });
      } else if (node.type === 'stickyNote') {
        emitLeafNode(node, 1, undefined);
      }
      return;
    }

    // Depth 1 -> H3 hoặc khối nội dung chính (Paragraph / Callout / Checklist / Image)
    if (depth === 1) {
      if (node.type === 'headingNode') {
        const d = node.data as HeadingNodeData;
        const title = d.title?.trim() || 'Mục nội dung';
        blocks.push({
          id: nextId('blk'),
          sourceNodeId: node.id,
          kind: 'heading',
          headingLevel: 3,
          text: title,
          edgeLabel: cleanLabel,
          indentLevel: 0,
        });
        if (d.subtitle?.trim()) {
          blocks.push({
            id: nextId('blk'),
            sourceNodeId: node.id,
            kind: 'paragraph',
            text: d.subtitle.trim(),
            indentLevel: 0,
          });
        }
        return;
      }

      if (node.type === 'textBlock') {
        const d = node.data as TextBlockData;
        if (d.title?.trim()) {
          blocks.push({
            id: nextId('blk'),
            sourceNodeId: node.id,
            kind: 'heading',
            headingLevel: 3,
            text: d.title.trim(),
            edgeLabel: cleanLabel,
            indentLevel: 0,
          });
        }
        if (d.content?.trim()) {
          blocks.push({
            id: nextId('blk'),
            sourceNodeId: node.id,
            kind: 'paragraph',
            text: d.content.trim(),
            edgeLabel: d.title?.trim() ? undefined : cleanLabel,
            indentLevel: 0,
          });
        }
        return;
      }

      emitLeafNode(node, 1, cleanLabel);
      return;
    }

    // Depth >= 2 -> Danh sách thụt lề (Nested Bullet points)
    emitNestedBulletNode(node, depth - 2, cleanLabel);
  };

  const emitLeafNode = (
    node: CanvasNode,
    _depth: number,
    edgeLabel?: string
  ) => {
    if (node.type === 'stickyNote') {
      const d = node.data as StickyNoteData;
      const text = d.content?.trim() || 'Ghi chú trống';
      if (d.color === 'yellow') {
        blocks.push({
          id: nextId('blk'),
          sourceNodeId: node.id,
          kind: 'emphasized_paragraph',
          text,
          edgeLabel,
          indentLevel: 0,
        });
      } else if (d.color === 'blue') {
        blocks.push({
          id: nextId('blk'),
          sourceNodeId: node.id,
          kind: 'info_callout',
          text,
          edgeLabel,
          indentLevel: 0,
        });
      } else if (d.color === 'pink') {
        blocks.push({
          id: nextId('blk'),
          sourceNodeId: node.id,
          kind: 'warning_callout',
          text,
          edgeLabel,
          indentLevel: 0,
        });
      } else {
        blocks.push({
          id: nextId('blk'),
          sourceNodeId: node.id,
          kind: 'checklist_item',
          text,
          edgeLabel,
          indentLevel: 0,
        });
      }
      return;
    }

    if (node.type === 'imageCard') {
      const d = node.data as ImageCardData;
      blocks.push({
        id: nextId('blk'),
        sourceNodeId: node.id,
        kind: 'image',
        text: d.caption?.trim() || d.fileName || 'Hình ảnh minh họa',
        imageUrl: d.imageUrl,
        imageCaption: d.caption?.trim() || d.fileName || '',
        edgeLabel,
        indentLevel: 0,
      });
      return;
    }

    if (node.type === 'textBlock') {
      const d = node.data as TextBlockData;
      blocks.push({
        id: nextId('blk'),
        sourceNodeId: node.id,
        kind: 'paragraph',
        title: d.title?.trim() || undefined,
        text: d.content?.trim() || d.title?.trim() || '',
        edgeLabel,
        indentLevel: 0,
      });
    }
  };

  const emitNestedBulletNode = (
    node: CanvasNode,
    indentLevel: number,
    edgeLabel?: string
  ) => {
    if (node.type === 'stickyNote') {
      const d = node.data as StickyNoteData;
      const subKindMap: Record<StickyNoteData['color'], NotebookBlockAST['bulletSubKind']> = {
        yellow: 'idea',
        blue: 'info',
        pink: 'warning',
        green: 'checklist',
      };
      blocks.push({
        id: nextId('blk'),
        sourceNodeId: node.id,
        kind: 'bullet_item',
        bulletSubKind: subKindMap[d.color],
        text: d.content?.trim() || '',
        edgeLabel,
        indentLevel,
      });
      return;
    }

    if (node.type === 'imageCard') {
      const d = node.data as ImageCardData;
      blocks.push({
        id: nextId('blk'),
        sourceNodeId: node.id,
        kind: 'bullet_item',
        bulletSubKind: 'image',
        text: d.caption?.trim() || d.fileName || 'Hình ảnh minh họa',
        imageUrl: d.imageUrl,
        imageCaption: d.caption?.trim() || '',
        edgeLabel,
        indentLevel,
      });
      return;
    }

    if (node.type === 'textBlock') {
      const d = node.data as TextBlockData;
      const combined = d.title?.trim()
        ? d.content?.trim()
          ? `${d.title.trim()}: ${d.content.trim()}`
          : d.title.trim()
        : d.content?.trim() || '';
      blocks.push({
        id: nextId('blk'),
        sourceNodeId: node.id,
        kind: 'bullet_item',
        bulletSubKind: 'text',
        title: d.title?.trim() || undefined,
        text: combined,
        edgeLabel,
        indentLevel,
      });
      return;
    }

    if (node.type === 'headingNode') {
      const d = node.data as HeadingNodeData;
      blocks.push({
        id: nextId('blk'),
        sourceNodeId: node.id,
        kind: 'bullet_item',
        bulletSubKind: 'text',
        title: d.title?.trim() || undefined,
        text: d.title?.trim() || '',
        edgeLabel,
        indentLevel,
      });
    }
  };

  const dfs = (nodeId: string, depth: number, edgeLabel?: string) => {
    if (visited.has(nodeId)) {
      // Đã duyệt trước đó -> phát sinh tham chiếu chéo để tránh lặp vô tận
      const targetNode = nodeMap.get(nodeId);
      if (targetNode) {
        blocks.push({
          id: nextId('blk'),
          sourceNodeId: nodeId,
          kind: 'cross_reference',
          text: getNodeShortTitle(targetNode),
          edgeLabel: edgeLabel?.trim() || 'tham chiếu',
          indentLevel: Math.max(0, depth - 2),
          targetAnchorId: nodeAnchorMap.get(nodeId),
        });
      }
      return;
    }

    const node = nodeMap.get(nodeId);
    if (!node || node.type === 'groupFrame') return;

    visited.add(nodeId);
    emitNodeAtDepth(node, depth, edgeLabel);

    const edgesOut = outgoingMap.get(nodeId) ?? [];
    for (const edge of edgesOut) {
      const nextLabel = edge.data?.label?.trim() || undefined;
      dfs(edge.target, depth + 1, nextLabel);
    }
  };

  /* ==========================================================================
     SẮP XẾP CÁC ĐƠN VỊ CẤP CHƯƠNG (GROUP FRAMES + UNGROUPED ROOTS) THEO Y -> X
     ========================================================================== */
  const ungroupedRoots = nonGroupNodes
    .filter((n) => {
      if (nodeToGroupMap.has(n.id)) return false;
      const inDeg = inDegreeMap.get(n.id) ?? 0;
      const outDeg = outDegreeMap.get(n.id) ?? 0;
      // HeadingNode luôn là điểm khởi đầu nếu không có mũi tên đi vào
      if (n.type === 'headingNode' && inDeg === 0) return true;
      // Node có in-degree === 0 và có liên kết đi ra là gốc nhánh logic
      return inDeg === 0 && outDeg > 0;
    });

  type TopLevelUnit =
    | { kind: 'group'; node: Extract<CanvasNode, { type: 'groupFrame' }> }
    | { kind: 'root'; node: CanvasNode };

  const topLevelUnits: TopLevelUnit[] = [
    ...groupNodes.map((g) => ({ kind: 'group' as const, node: g })),
    ...ungroupedRoots.map((r) => ({ kind: 'root' as const, node: r })),
  ].sort((a, b) => compareBySpatialOrder(a.node, b.node));

  let chapterCount = 0;

  for (const unit of topLevelUnits) {
    if (unit.kind === 'group') {
      const gNode = unit.node;
      const gData = gNode.data as GroupFrameData;
      const groupTitle = gData.title?.trim() || 'Nhóm chuyên đề';
      const anchorId = registerAnchor(gNode.id, 1, groupTitle);
      chapterCount += 1;

      blocks.push({
        id: nextId('blk'),
        sourceNodeId: gNode.id,
        kind: 'heading',
        headingLevel: 1,
        anchorId,
        text: groupTitle,
        indentLevel: 0,
      });

      if (gData.description?.trim()) {
        blocks.push({
          id: nextId('blk'),
          sourceNodeId: gNode.id,
          kind: 'paragraph',
          text: gData.description.trim(),
          indentLevel: 0,
        });
      }

      const members = groupMembersMap.get(gNode.id) ?? [];
      const memberIdSet = new Set(members.map((m) => m.id));

      // Tính inDegree nội bộ trong nhóm để tìm gốc của nhóm
      const localInDegree = new Map<string, number>();
      for (const m of members) localInDegree.set(m.id, 0);
      for (const e of validEdges) {
        if (memberIdSet.has(e.source) && memberIdSet.has(e.target)) {
          localInDegree.set(e.target, (localInDegree.get(e.target) ?? 0) + 1);
        }
      }

      const groupRoots = members.filter(
        (m) => (localInDegree.get(m.id) ?? 0) === 0
      );

      for (const rootMember of groupRoots) {
        if (!visited.has(rootMember.id)) {
          dfs(rootMember.id, 1);
        }
      }

      // Phòng trường hợp có chu trình hoặc thành viên còn sót trong Group Frame
      for (const remainingMember of members) {
        if (!visited.has(remainingMember.id)) {
          dfs(remainingMember.id, 1);
        }
      }
    } else {
      if (!visited.has(unit.node.id)) {
        chapterCount += 1;
        dfs(unit.node.id, 0);
      }
    }
  }

  // Kiểm tra các chu trình thuần (các node có liên kết nhưng mọi node đều inDegree >= 1)
  const remainingConnected = nonGroupNodes
    .filter((n) => {
      if (visited.has(n.id)) return false;
      const inDeg = inDegreeMap.get(n.id) ?? 0;
      const outDeg = outDegreeMap.get(n.id) ?? 0;
      return inDeg > 0 || outDeg > 0;
    })
    .sort(compareBySpatialOrder);

  for (const cycleNode of remainingConnected) {
    if (!visited.has(cycleNode.id)) {
      chapterCount += 1;
      dfs(cycleNode.id, 0);
    }
  }

  /* ==========================================================================
     BƯỚC 4: XỬ LÝ CÁC NODE RỜI RẠC (ORPHAN NODES)
     Các Node chưa nối mũi tên và không nằm trong Group Frame nào
     ========================================================================== */
  const orphanNodes = nonGroupNodes
    .filter((n) => !visited.has(n.id))
    .sort(compareBySpatialOrder);

  if (orphanNodes.length > 0) {
    const orphanHeading = '📌 Ghi chú rời / Ý tưởng chưa phân loại';
    const anchorId = registerAnchor('__orphans__', 2, orphanHeading);
    blocks.push({
      id: nextId('blk'),
      sourceNodeId: '__orphans__',
      kind: 'heading',
      headingLevel: 2,
      anchorId,
      text: orphanHeading,
      indentLevel: 0,
    });

    for (const orphan of orphanNodes) {
      visited.add(orphan.id);
      if (orphan.type === 'textBlock') {
        const d = orphan.data as TextBlockData;
        if (d.title?.trim()) {
          blocks.push({
            id: nextId('blk'),
            sourceNodeId: orphan.id,
            kind: 'heading',
            headingLevel: 3,
            text: d.title.trim(),
            indentLevel: 0,
          });
        }
        if (d.content?.trim()) {
          blocks.push({
            id: nextId('blk'),
            sourceNodeId: orphan.id,
            kind: 'paragraph',
            text: d.content.trim(),
            indentLevel: 0,
          });
        }
      } else {
        emitLeafNode(orphan, 1);
      }
    }
  }

  /* ==========================================================================
     BIÊN DỊCH AST SANG MARKDOWN CHUẨN KHOA HỌC
     ========================================================================== */
  const mdLines: string[] = [];
  const docTitle = projectTitle.trim() || 'Tài liệu Notebook Ý tưởng';

  if (blocks.length > 0) {
    // Thêm mục lục Markdown ở đầu file
    if (toc.length > 0) {
      mdLines.push(`> Tài liệu được biên dịch tự động từ sơ đồ **${docTitle}**`);
      mdLines.push('');
      mdLines.push('## Mục lục');
      for (const item of toc) {
        const indent = item.level === 2 ? '  ' : '';
        mdLines.push(`${indent}- [${item.text}](#${item.id})`);
      }
      mdLines.push('');
      mdLines.push('---');
      mdLines.push('');
    }

    for (const block of blocks) {
      const labelPrefix = block.edgeLabel ? `**[${block.edgeLabel}]** ➔ ` : '';

      switch (block.kind) {
        case 'heading': {
          const hashes = '#'.repeat(block.headingLevel ?? 2);
          mdLines.push(`${hashes} ${labelPrefix}${block.text}`);
          mdLines.push('');
          break;
        }
        case 'paragraph': {
          mdLines.push(`${labelPrefix}${block.text}`);
          mdLines.push('');
          break;
        }
        case 'emphasized_paragraph': {
          mdLines.push(`${labelPrefix}*${block.text}*`);
          mdLines.push('');
          break;
        }
        case 'info_callout': {
          mdLines.push(`> **ℹ️ Dữ liệu / Dẫn chứng:** ${labelPrefix}${block.text}`);
          mdLines.push('');
          break;
        }
        case 'warning_callout': {
          mdLines.push(`> **⚠️ Vấn đề / Rủi ro:** ${labelPrefix}${block.text}`);
          mdLines.push('');
          break;
        }
        case 'checklist_item': {
          mdLines.push(`- [ ] ${labelPrefix}${block.text}`);
          break;
        }
        case 'image': {
          if (labelPrefix) {
            mdLines.push(`${labelPrefix}`);
          }
          const imgSrc = block.imageUrl?.startsWith('data:')
            ? `${block.sourceNodeId}.jpg`
            : block.imageUrl || '';
          if (imgSrc) {
            mdLines.push(`![${block.imageCaption || block.text}](${imgSrc})`);
          } else {
            mdLines.push(`*[Hình ảnh: ${block.imageCaption || block.text}]*`);
          }
          if (block.imageCaption) {
            mdLines.push(`*Chú thích: ${block.imageCaption}*`);
          }
          mdLines.push('');
          break;
        }
        case 'bullet_item': {
          const indent = '  '.repeat(block.indentLevel);
          if (block.bulletSubKind === 'checklist') {
            mdLines.push(`${indent}- [ ] ${labelPrefix}${block.text}`);
          } else if (block.bulletSubKind === 'warning') {
            mdLines.push(`${indent}- **⚠️ Cảnh báo:** ${labelPrefix}${block.text}`);
          } else if (block.bulletSubKind === 'info') {
            mdLines.push(`${indent}- **ℹ️ Dữ liệu:** ${labelPrefix}${block.text}`);
          } else if (block.bulletSubKind === 'idea') {
            mdLines.push(`${indent}- *${labelPrefix}${block.text}*`);
          } else if (block.bulletSubKind === 'image') {
            mdLines.push(`${indent}- ${labelPrefix}${block.text}`);
            const imgSrc = block.imageUrl?.startsWith('data:')
              ? `${block.sourceNodeId}.jpg`
              : block.imageUrl || '';
            if (imgSrc) {
              mdLines.push(`${indent}  ![${block.imageCaption || block.text}](${imgSrc})`);
            }
          } else {
            mdLines.push(`${indent}- ${labelPrefix}${block.text}`);
          }
          break;
        }
        case 'cross_reference': {
          const indent = '  '.repeat(block.indentLevel);
          const linkTarget = block.targetAnchorId ? `(#${block.targetAnchorId})` : '';
          mdLines.push(
            `${indent}- ${labelPrefix}*Tham chiếu tới: [${block.text}]${linkTarget}*`
          );
          break;
        }
      }
    }
  }

  const compileTimeMs = Number((performance.now() - startTime).toFixed(2));

  return {
    projectTitle: docTitle,
    toc,
    blocks,
    markdown: mdLines.join('\n').replace(/\n{3,}/g, '\n\n').trim(),
    stats: {
      totalNodes: nodes.length,
      totalEdges: validEdges.length,
      chapterCount,
      groupCount: groupNodes.length,
      orphanCount: orphanNodes.length,
      compileTimeMs,
    },
  };
}
