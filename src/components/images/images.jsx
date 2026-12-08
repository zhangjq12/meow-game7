import { Image } from "antd";
import { useState } from "react";

export const ImageShow = () => {
  const [visible, setVisible] = useState(false);
  return (
    <div className="modal-photo-container">
      <Image
        preview={{
          visible: false,
        }}
        width={200}
        src="assets/letter2025v.jpg"
        onClick={() => setVisible(true)}
      />
      <div
        style={{
          display: "none",
        }}
      >
        <Image.PreviewGroup
          preview={{
            visible,
            onVisibleChange: (vis) => setVisible(vis),
          }}
        >
          <Image src="assets/letter20261209.jpg" />
          <Image src="assets/danren20261209_1.JPG" />
          <Image src="assets/hezhao20261209.JPG" />
          <Image src="assets/hezhao20261209_2.JPG" />
          {/* <Image src="assets/piaoliang2024.png" /> */}
          {/* <Image src="assets/hezhao2026527.png" /> */}
        </Image.PreviewGroup>
      </div>
    </div>
  );
};
