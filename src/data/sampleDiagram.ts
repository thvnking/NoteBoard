import { MarkerType } from '@xyflow/react';
import type { CanvasEdge, CanvasNode } from '../types/canvas';

export const SAMPLE_DIAGRAM_TITLE = 'Kiến trúc Sản phẩm & Ra mắt AuraRing Gen 2';

export const SAMPLE_DIAGRAM_NODES: CanvasNode[] = [
  // CHƯƠNG 1: Heading Node (H1) -> Root Detection
  {
    id: 'heading-ch1',
    type: 'headingNode',
    position: { x: 40, y: 40 },
    data: {
      title: '1. Bài toán Thị trường & Định vị Sản phẩm',
      subtitle: 'Xác định khoảng trống giá trị cho thiết bị đeo tay siêu nhỏ không màn hình.',
      level: 'h1',
    },
  },
  // Depth 1: Blue Sticky Note (Info Callout)
  {
    id: 'sticky-market-blue',
    type: 'stickyNote',
    position: { x: 420, y: 20 },
    data: {
      color: 'blue',
      content:
        'Báo cáo thị trường Wearable 2025: Phân khúc Smart Ring tăng trưởng 24.3% CAGR; 68% người dùng ngừng đeo đồng hồ thông minh ban đêm vì gây cấn tay.',
    },
  },
  // Depth 1: Pink Sticky Note (Warning Callout)
  {
    id: 'sticky-problem-pink',
    type: 'stickyNote',
    position: { x: 420, y: 220 },
    data: {
      color: 'pink',
      content:
        'Nhẫn thông minh thế hệ cũ thường sai lệch nhịp tim khi người dùng vận động mạnh và pin chỉ trụ được 3.5 ngày khi bật SpO2 liên tục.',
    },
  },
  // Depth 2: Yellow Sticky Note (Nested bullet - Ý tưởng)
  {
    id: 'sticky-idea-yellow',
    type: 'stickyNote',
    position: { x: 760, y: 20 },
    data: {
      color: 'yellow',
      content:
        'Thiết kế lại cấu trúc Titanium 2.4g kết hợp cảm biến PPG quang học kép áp sát động mạch ngón tay để giảm nhiễu cơ học.',
    },
  },
  // Depth 2 -> Depth 3: Green Sticky Note (Nested Checklist - Kết luận/Hành động)
  {
    id: 'sticky-action-green',
    type: 'stickyNote',
    position: { x: 760, y: 220 },
    data: {
      color: 'green',
      content:
        'Hoàn thiện nguyên mẫu Titanium Grade-5 và chạy thử nghiệm độ chính xác HRV trên 120 tình nguyện viên trong 14 ngày.',
    },
  },
  // Depth 3: Image Card (Nested visual proof)
  {
    id: 'image-hardware',
    type: 'imageCard',
    position: { x: 1090, y: 90 },
    data: {
      imageUrl: '/src/assets/images/auraring_hardware_render_1796280612061.jpg',
      caption: 'Nguyên mẫu công nghiệp AuraRing Gen 2 với cụm cảm biến quang học kép ở mặt trong.',
      fileName: 'auraring_hardware_render.jpg',
    },
  },

  // CHƯƠNG 2: GROUP FRAME (Spatial Grouping - Bước 3)
  {
    id: 'group-software',
    type: 'groupFrame',
    position: { x: 40, y: 460 },
    zIndex: -1,
    style: { width: 960, height: 420 },
    data: {
      title: '2. Nền tảng Phần mềm Bio-Recovery & Trải nghiệm Di động',
      description: 'Các khối nằm trong khung này được thuật toán gom chung vào Chương 2.',
    },
  },
  {
    id: 'text-app-core',
    type: 'textBlock',
    position: { x: 80, y: 545 },
    data: {
      title: 'Kiến trúc Đồng bộ Bluetooth LE & Phân tích Giấc ngủ',
      content:
        'Dữ liệu thô từ nhẫn được nén cục bộ trong bộ nhớ flash 7 ngày và đồng bộ tức thì mỗi sáng qua BLE 5.3, tính toán điểm phục hồi dựa trên đường nền HRV cá nhân.',
    },
  },
  {
    id: 'image-app-ui',
    type: 'imageCard',
    position: { x: 440, y: 530 },
    data: {
      imageUrl: '/src/assets/images/sleep_analytics_interface_1796280614127.jpg',
      caption: 'Giao diện phân tích Bio-Recovery hiển thị biểu đồ HRV và thời lượng giấc ngủ sâu.',
      fileName: 'sleep_analytics_interface.jpg',
    },
  },
  {
    id: 'sticky-launch-green',
    type: 'stickyNote',
    position: { x: 785, y: 550 },
    style: { width: 195 },
    data: {
      color: 'green',
      content:
        'Phát hành bộ Sizing Kit miễn phí trước 3 tuần để giảm tỷ lệ đổi trả size dưới 2%.',
    },
  },

  // BƯỚC 4: ORPHAN NODES (Không nối mũi tên & ngoài Group Frame)
  {
    id: 'orphan-idea-1',
    type: 'stickyNote',
    position: { x: 1090, y: 490 },
    data: {
      color: 'yellow',
      content:
        'Ý tưởng mở rộng tương lai: Bổ sung phiên bản màu Vàng hồng (Rose Gold) cho nhóm khách hàng nữ.',
    },
  },
  {
    id: 'orphan-risk-2',
    type: 'stickyNote',
    position: { x: 1090, y: 690 },
    data: {
      color: 'pink',
      content:
        'Cần kiểm tra lại chứng nhận chống nước 100m khi sản xuất hàng loạt tại nhà máy mới.',
    },
  },
];

export const SAMPLE_DIAGRAM_EDGES: CanvasEdge[] = [
  {
    id: 'e-ch1-blue',
    source: 'heading-ch1',
    sourceHandle: 'right',
    target: 'sticky-market-blue',
    targetHandle: 'left',
    type: 'labeledEdge',
    markerEnd: { type: MarkerType.ArrowClosed, width: 18, height: 18 },
    data: {
      label: 'tham chiếu',
      lineStyle: 'dashed',
    },
  },
  {
    id: 'e-ch1-pink',
    source: 'heading-ch1',
    sourceHandle: 'right',
    target: 'sticky-problem-pink',
    targetHandle: 'left',
    type: 'labeledEdge',
    markerEnd: { type: MarkerType.ArrowClosed, width: 18, height: 18 },
    data: {
      label: 'nguyên nhân',
      lineStyle: 'solid',
    },
  },
  {
    id: 'e-pink-yellow',
    source: 'sticky-problem-pink',
    sourceHandle: 'right',
    target: 'sticky-idea-yellow',
    targetHandle: 'left',
    type: 'labeledEdge',
    markerEnd: { type: MarkerType.ArrowClosed, width: 18, height: 18 },
    data: {
      label: 'giải pháp',
      lineStyle: 'solid',
    },
  },
  {
    id: 'e-yellow-green',
    source: 'sticky-idea-yellow',
    sourceHandle: 'bottom',
    target: 'sticky-action-green',
    targetHandle: 'top',
    type: 'labeledEdge',
    markerEnd: { type: MarkerType.ArrowClosed, width: 18, height: 18 },
    data: {
      label: 'bước tiếp theo',
      lineStyle: 'solid',
    },
  },
  {
    id: 'e-yellow-img',
    source: 'sticky-idea-yellow',
    sourceHandle: 'right',
    target: 'image-hardware',
    targetHandle: 'left',
    type: 'labeledEdge',
    markerEnd: { type: MarkerType.ArrowClosed, width: 18, height: 18 },
    data: {
      label: 'tham chiếu',
      lineStyle: 'dashed',
    },
  },
  {
    id: 'e-app-ui',
    source: 'text-app-core',
    sourceHandle: 'right',
    target: 'image-app-ui',
    targetHandle: 'left',
    type: 'labeledEdge',
    markerEnd: { type: MarkerType.ArrowClosed, width: 18, height: 18 },
    data: {
      label: 'tham chiếu',
      lineStyle: 'solid',
    },
  },
  {
    id: 'e-ui-launch',
    source: 'image-app-ui',
    sourceHandle: 'right',
    target: 'sticky-launch-green',
    targetHandle: 'left',
    type: 'labeledEdge',
    markerEnd: { type: MarkerType.ArrowClosed, width: 18, height: 18 },
    data: {
      label: 'bước tiếp theo',
      lineStyle: 'solid',
    },
  },
];
