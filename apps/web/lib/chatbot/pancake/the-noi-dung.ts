/**
 * TỆP SINH — đừng sửa tay. Nội dung thẻ "Hỗ trợ trả lời" Pancake (chỉ thẻ có trong the-tra-loi.ts) bot được gửi.
 * Cập nhật: xuất lại từ Pancake rồi chạy scripts/the-tra-loi-tu-xlsx.ts "<tệp>.xlsx".
 */
export const NGAY_XUAT_THE = "2026-11-30";
export const NOI_DUNG_THE: Readonly<Record<string, readonly { chu: string; anh: readonly string[]; chiNv?: string }[]>> = {
  "baotri": [
    {
      "chu": "Dạ em gửi anh/chị ước tính tổng chi phí vận hành/bảo trì hàng năm (gồm muối hoàn nguyên, bảo trì và chia nhỏ chi phí hao mòn lõi lọc theo từng năm):\n\n1. WH15A: ~7.4 triệu/năm\n\n2. WH30A: ~15.2 triệu/năm\n\n3. WH15A ECO: ~9.6 triệu/năm\n\n3. WH30A ECO: ~12.6 triệu/năm\n\n(Chi tiết từng hạng mục chi phí anh/chị xem trong bảng ảnh đính kèm phía trên giúp em nhé ạ!)",
      "anh": [
        "https://content.pancake.vn/2-25/2025/8/14/4b3ecde723a05ffc12a3ee0f74722d07a671cde0.jpg" // pii-ok: mã ảnh CDN
      ]
    },
    {
      "chu": "Dạ anh/chị, em xin phép lưu ý thêm 2 điểm khác biệt quan trọng ạ:\n\n1. Về chi phí thay lõi\nLõi lọc tổng GE là cụm cột lọc nguyên khối nhập khẩu đồng bộ từ hãng, khi thay sẽ thay cả cột lọc đã được đóng kín tại nhà máy. Điều này giúp đảm bảo 100% chất lượng vật liệu lọc và tránh tình trạng trà trộn hoặc thay thế vật liệu không đúng tiêu chuẩn như mô hình đổ vật liệu rời đang khá phổ biến trên thị trường ạ.\n\n2. Về chi phí bảo trì\nMỗi lần bảo trì, kỹ thuật viên của hãng không chỉ kiểm tra bên ngoài hay bổ sung muối hoàn nguyên mà sẽ thực hiện kiểm tra tổng thể hệ thống, đo các chỉ số nước, điều chỉnh thông số vận hành, vệ sinh chuyên sâu và đưa ra khuyến nghị sử dụng phù hợp cho từng gia đình. Sau bảo trì, khách hàng sẽ nhận được báo cáo kết quả để theo dõi tình trạng hệ thống và chất lượng nước ạ.\n\nVì vậy, chi phí của GE không chỉ là thay vật tư hay bảo trì đơn thuần mà là để đảm bảo hệ thống vận hành ổn định nhiều năm và chất lượng nước luôn đạt tiêu chuẩn thiết kế của hãng ạ.",
      "anh": []
    }
  ],
  "catalogue": [
    {
      "chu": "Dạ em xin phép gửi catalogue của hãng:\n1. Lọc tổng: https://heyzine.com/flip-book/97840ba1c3.html\n2. Lọc nước uống: https://heyzine.com/flip-book/26f2edf57f.html",
      "anh": []
    }
  ],
  "hinhlapdat": [
    {
      "chu": "Dạ đây là hình ảnh lắp đặt của bộ WH30A \nKích thước sâu 850 x rộng 750 x cao 1715 mm \n(Nếu lắp ngoài trời cần trang bị thêm tủ sâu 1000 x rộng 850 x cao 1820 mm)\n\nVề khả năng xử lý cặn canxi/magie, mẫu này tương đương với bộ WH30A ECO. Tuy nhiên, khả năng xử lý clo dư, chất hữu cơ có hại, mùi/màu bất thường, kim loại nặng và một số nhóm hóa chất khó phân hủy sẽ tốt hơn nhờ sử dụng vật liệu than cao cấp hơn và có cơ chế tái sinh vật liệu, giúp kéo dài thời gian sử dụng và hạn chế việc phải thay vật liệu thường xuyên ạ.",
      "anh": [
        "https://content.pancake.vn/2-25/2025/4/5/4b9484a9c4f77a0d776c786d8329e7eebe1b6d40.jpg", // pii-ok: mã ảnh CDN
        "https://content.pancake.vn/2-25/2025/4/5/c60e3fefa8224de9968b720bee700cb9a779f380.jpg", // pii-ok: mã ảnh CDN
        "https://content.pancake.vn/2-25/2025/4/5/4a87e594a774f819ff5cf9ed56e2509d4fde9c94.jpg", // pii-ok: mã ảnh CDN
        "https://content.pancake.vn/2-25/2025/7/6/b60f4d6fbb8214431d1a0c519129fd221923fa92.jpg", // pii-ok: mã ảnh CDN
        "https://content.pancake.vn/2-25/2025/7/6/6307c207dc902f2c64201da23ee5ca65102060ae.jpg", // pii-ok: mã ảnh CDN
        "https://content.pancake.vn/2-25/2025/7/6/3c28a9e681118be6ddb6d1537c0a3a906ff168ed.jpg", // pii-ok: mã ảnh CDN
        "https://content.pancake.vn/2-25/2025/7/6/8dda22f7735766e9b62b692a25da37d22abbd212.jpg" // pii-ok: mã ảnh CDN
      ]
    },
    {
      "chu": "Dạ đây là hình ảnh lắp đặt của bộ WH15A\nKích thước sâu 650 x rộng 750 x cao 750 mm\n\nVề khả năng xử lý cặn canxi/magie, mẫu này tương đương với bộ WH15A ECO. Tuy nhiên, khả năng xử lý clo dư, chất hữu cơ có hại, mùi/màu bất thường, kim loại nặng và một số nhóm hóa chất khó phân hủy sẽ tốt hơn nhờ sử dụng vật liệu than cao cấp hơn và có cơ chế tái sinh vật liệu, giúp kéo dài thời gian sử dụng và hạn chế việc phải thay vật liệu thường xuyên ạ.",
      "anh": [
        "https://content.pancake.vn/2-25/2025/4/5/5b93b30528cdc8ed47e00b54ded4f98b2cefccf2.jpg", // pii-ok: mã ảnh CDN
        "https://content.pancake.vn/2-24/2024/11/1/c0b3761bdbbdf384d934c24fdaaed01a3497eec1.jpg", // pii-ok: mã ảnh CDN
        "https://content.pancake.vn/2-25/2025/7/6/0c3d00cbaa6c8d746e6cc7476a3099079e8d963c.jpg", // pii-ok: mã ảnh CDN
        "https://content.pancake.vn/2-25/2025/7/6/7dec9f96a5713ba333cca2116c4750e23b3c9c1a.jpg", // pii-ok: mã ảnh CDN
        "https://content.pancake.vn/2-2602/2026/2/4/65b40bda4d592d6c97897641c4298eaa07038cbf.jpg", // pii-ok: mã ảnh CDN
        "https://content.pancake.vn/2-2610/2026/10/19/1118c1f0790ed292f736dd6113ae9690fe7cd0dd.jpg", // pii-ok: mã ảnh CDN
        "https://content.pancake.vn/2-2604/2026/4/8/226f86ec3780c24053cfd0a06e9b8e6f7b07d0cb.jpg" // pii-ok: mã ảnh CDN
      ]
    },
    {
      "chu": "Dạ đây là hình ảnh lắp đặt của bộ WH15A ECO \nKích thước sâu 400 x rộng 1400 x cao 1100 mm\n\nMẫu này tập trung tối ưu vào khả năng xử lý cặn canxi/magie gây đóng cặn, đồng thời hỗ trợ xử lý clo dư và cặn trong nước ạ.",
      "anh": [
        "https://content.pancake.vn/2-25/2025/4/5/7df3334b72a73446a870b50d59371401c3fd6f77.avif", // pii-ok: mã ảnh CDN
        "https://content.pancake.vn/2-25/2025/4/5/aafc046d78237e43f3a6277aab6b846f3c480784.jpg", // pii-ok: mã ảnh CDN
        "https://content.pancake.vn/2-25/2025/7/6/02a270cfefd094510e4955f614eeb53c983a32d7.jpg", // pii-ok: mã ảnh CDN
        "https://content.pancake.vn/2-25/2025/7/29/ed14e45ed26e60c56d006f73345b86791fd139cd.jpg", // pii-ok: mã ảnh CDN
        "https://content.pancake.vn/2-2602/2026/2/4/7b2bffe04dd56213ec9c1ab78c7d1ab91456f582.jpg", // pii-ok: mã ảnh CDN
        "https://content.pancake.vn/2-2602/2026/2/4/a82d3847cbf0ed69268fd9dd04fa9da056f3bd2d.jpg", // pii-ok: mã ảnh CDN
        "https://content.pancake.vn/2-2602/2026/2/4/7a630ea94743a4d34c30ed2fe978e352c1dbc9f7.jpg" // pii-ok: mã ảnh CDN
      ]
    },
    {
      "chu": "Dạ đây là hình ảnh lắp đặt của bộ WH30A ECO \nKích thước sâu 400 x rộng 1400 x cao 1500 mm\n\nMẫu này tập trung tối ưu vào khả năng xử lý cặn canxi/magie gây đóng cặn, đồng thời hỗ trợ xử lý clo dư và cặn trong nước ạ.",
      "anh": [
        "https://content.pancake.vn/2-25/2025/8/8/6c2dcd1d8cf1f43b88b5eae5812094d03ecc82a6.jpg", // pii-ok: mã ảnh CDN
        "https://content.pancake.vn/2-2510/2025/10/13/0e0a776705d944a4d23685615f929eab30692e43.jpg", // pii-ok: mã ảnh CDN
        "https://content.pancake.vn/2-2602/2026/2/4/0ed81af251ee1b181dad7f82c2192cfdcafaeda6.jpg", // pii-ok: mã ảnh CDN
        "https://content.pancake.vn/2-2602/2026/2/4/cf92c3de7f86003ad9ddd67e4d122bf0a2460e49.jpg", // pii-ok: mã ảnh CDN
        "https://content.pancake.vn/2-2602/2026/2/4/2e192ba37115faac91cf9ea4b7d1b33524eca6b6.jpg" // pii-ok: mã ảnh CDN
      ]
    },
    {
      "chu": "Em xin gửi anh/chị một số hình ảnh thực tế từ các công trình bên em đã lắp đặt không sử dụng tủ bao che ạ. \n\nAnh/chị có thể lựa chọn phương án làm mái che bằng tấm alu hoặc các vật liệu phù hợp khác để hạn chế tác động trực tiếp của nắng, mưa lên thiết bị, giúp bảo vệ hệ thống và đảm bảo độ bền trong quá trình sử dụng lâu dài ạ.",
      "anh": [
        "https://content.pancake.vn/2-2610/2026/10/22/826ccdd02ecfb15555b60032da53f0660a0c67b6.jpg", // pii-ok: mã ảnh CDN
        "https://content.pancake.vn/2-2610/2026/10/22/2c8dbcb9a0ce404ce655424fd5d894ecaee39926.jpg", // pii-ok: mã ảnh CDN
        "https://content.pancake.vn/2-2609/2026/9/28/13df48d17eb7de89c660a2f6427d99d9bd11b71b.jpg", // pii-ok: mã ảnh CDN
        "https://content.pancake.vn/2-2609/2026/9/28/b5068b719622084d48a88b1f0f4376d717a5feb8.jpg", // pii-ok: mã ảnh CDN
        "https://content.pancake.vn/2-2610/2026/10/22/85ac4fd1f7a18485885a70ff4d0b1c4fa605ee65.jpg" // pii-ok: mã ảnh CDN
      ]
    }
  ],
  "whproductinfo": [
    {
      "chu": "Dạ em gửi anh/chị thông tin bộ lọc tổng GE WH30A:\n- Công dụng: Sạch độc chất, sạch Clo và triệt tiêu hoàn toàn cặn Canxi (hết hẳn bám cặn, xơ rối da tóc).\n- Phù hợp: Villa, biệt thự lớn hoặc số lượng người sử dụng nhiều\n- Giá trọn gói: 249.950.000đ (Gồm lắp đặt + Bảo hành 10 năm + Miễn phí 4 lần bảo trì năm đầu).",
      "anh": [
        "https://content.pancake.vn/2-25/2025/4/15/c24cf09f01986bf991b86c4a8c86b5246e7f545d.jpg" // pii-ok: mã ảnh CDN
      ]
    },
    {
      "chu": "Dạ em gửi anh/chị thông tin bộ lọc tổng GE 30A ECO\n- Công dụng: Khử sạch Clo, độc tố và triệt tiêu hoàn toàn cặn Canxi (độ cứng cao từ 90ppm) giúp bảo vệ da tóc, thiết bị.\n- Phù hợp: Chung cư, nhà phố (chỉ tập trung làm mềm nước)\n- Giá trọn gói: 149.950.000đ (Gồm: Bảo hành làm mềm 10 năm + Miễn phí 2 lần bảo trì năm đầu).",
      "anh": [
        "https://content.pancake.vn/2-25/2025/8/14/e135dd11e4f8fc590318c2d8d7627fa1e15e1cc6.jpg" // pii-ok: mã ảnh CDN
      ]
    },
    {
      "chu": "Dạ em gửi anh/chị thông tin bộ lọc tổng GE WH15A:\n- Công dụng: Sạch độc chất, sạch Clo và triệt tiêu hoàn toàn cặn Canxi (hết hẳn bám cặn, xơ rối da tóc).\n- Phù hợp: Chung cư hoặc số lượng người sử dụng ít\n- Giá trọn gói: 179.950.000đ (Gồm: Bảo hành 10 năm + Miễn phí 4 lần bảo trì năm đầu).",
      "anh": [
        "https://content.pancake.vn/2-25/2025/4/15/8943d4ad35b18560605fae8e3974845b7712c5c4.jpg" // pii-ok: mã ảnh CDN
      ]
    },
    {
      "chu": "Dạ em gửi anh/chị thông tin bộ lọc tổng GE 15A ECO\n- Công dụng: Khử sạch Clo, độc tố và triệt tiêu hoàn toàn cặn Canxi (độ cứng cao từ 90ppm) giúp bảo vệ da tóc, thiết bị.\n- Phù hợp: Chung cư, nhà phố (chỉ tập trung làm mềm nước)\n- Giá trọn gói: 119.950.000đ (Gồm: Bảo hành làm mềm 10 năm + Miễn phí 2 lần bảo trì năm đầu).",
      "anh": [
        "https://content.pancake.vn/2-25/2025/4/15/f7f11b8aa8d84c06529c71e458586231d3373b2f.jpg" // pii-ok: mã ảnh CDN
      ]
    }
  ],
  "baohanh": [
    {
      "chu": "Dạ bên em áp dụng chính sách Bảo hành điện tử chính hãng cho máy lọc nước uống để bàn/âm tủ bếp: Bảo hành 1 năm toàn bộ thiết bị | 5 năm cho linh kiện cốt lõi (bơm, bo mạch).",
      "anh": []
    },
    {
      "chu": "Hệ thống Lọc tổng đầu nguồn: Bảo hành 1 năm toàn bộ thiết bị | 10 năm cho linh kiện cốt lõi (vỏ sợi thủy tinh, hệ thống ống, van tank muối) | Bảo trì trọn đời (miễn phí năm đầu).\n\n(Chính sách không áp dụng với vật tư tiêu hao. Anh/chị có thể xem chi tiết tại: https://cs.gwt.vn/)",
      "anh": []
    }
  ],
  "sanxuat": [
    {
      "chu": "Dạ em gửi anh/chị thông tin: \n1. Xuất xứ: GE là Top 20 thương hiệu Mỹ. 100% thiết bị được sản xuất tại nhà máy công nghệ cao của GE tại Trung Quốc (tương tự Apple, Tesla) theo tiêu chuẩn toàn cầu xuất đi Mỹ/Âu.\n\n2. Chính hãng: Bên em là công ty con trực tiếp của hãng tại Việt Nam, cam kết dịch vụ và sản phẩm chuẩn hãng 100%. Cam kết hoàn tiền và bồi thường gấp 10 lần nếu phát hiện hàng không chính hãng.\n\n3. Pháp lý: Cung cấp đầy đủ CO, CQ và giấy tờ cần thiết khi thanh toán hợp đồng cho anh/chị ạ.",
      "anh": []
    }
  ],
  "CTS10info": [
    {
      "chu": "MÁY LỌC NƯỚC GIỮ KHOÁNG GE CTS10 – DÒNG ĐỂ BÀN MỚI NHẤT\n\nTích hợp trọn bộ tính năng thông minh trong một thiết kế nhỏ gọn, sang trọng:\n\n- 3 trong 1: Làm Nóng - Lạnh - Tạo Nước Có Ga Tươi (Sparkling) ngay tại nhà để pha juice, cold brew...\n\n- Công nghệ G+ Mineral độc quyền: Giữ trọn 8 khoáng chất tự nhiên cực tốt cho sức khỏe.\n\n- 15 mức nhiệt độ: Tùy chỉnh linh hoạt từ nước lạnh 7°C đến nước nóng 100°C.\n\n- Siêu sạch & An toàn: 5 bước lọc trong 1 lõi + Diệt khuẩn UVC Flow theo dòng chảy (diệt 99.999% vi khuẩn tận vòi).\n\n- Tiện lợi: Không cần lắp đặt phức tạp, chỉ cần cắm điện là dùng được ngay ạ!",
      "anh": [
        "https://content.pancake.vn/2-2606/2026/6/2/c0a0bbf6a19359c5c5e7f7f4f23e15de6c713c4e.jpg", // pii-ok: mã ảnh CDN
        "https://content.pancake.vn/2-2606/2026/6/2/5df24625d92470a4753e75897be2187b63bae1e5.jpg", // pii-ok: mã ảnh CDN
        "https://content.pancake.vn/2-2606/2026/6/2/3120957f9f60265dc5a4cef63cf4df639d31a3dd.jpg", // pii-ok: mã ảnh CDN
        "https://content.pancake.vn/2-2606/2026/6/2/8ffcc7f6593cc32c65f598a52797ff5140efe768.jpg", // pii-ok: mã ảnh CDN
        "https://content.pancake.vn/2-2606/2026/6/2/55485ee63ec7a3a8f09abe8f94fa30effd13b120.jpg", // pii-ok: mã ảnh CDN
        "https://content.pancake.vn/2-2606/2026/6/2/45a16531e71a048b7962e421118322f76ad65b3d.jpg", // pii-ok: mã ảnh CDN
        "https://content.pancake.vn/2-2606/2026/6/2/da9ff0e789a50d7c91e12283ccde0095844cba88.jpg", // pii-ok: mã ảnh CDN
        "https://content.pancake.vn/2-2606/2026/6/2/b0d7a552b7851046f754dc7e2db0624214ffb647.jpg", // pii-ok: mã ảnh CDN
        "https://content.pancake.vn/2-2606/2026/6/2/91e026032da32d8edfa63ac416e98dcb83e0d54a.jpg", // pii-ok: mã ảnh CDN
        "https://content.pancake.vn/2-2606/2026/6/2/0092de05c6eddb0c019c7b9b6c0ba0e8cf627a35.jpg", // pii-ok: mã ảnh CDN
        "https://content.pancake.vn/2-2606/2026/6/2/b13f235dc57d17a546ae2fdf874d4ec95418c931.jpg" // pii-ok: mã ảnh CDN
      ]
    },
    {
      "chu": "Dạ em gửi anh/chị thông tin về lõi lọc và bình ga CO2 của máy CTS10 ạ:\n\n1. Lõi lọc CFNC (5 trong 1): Thiết kế nhỏ gọn, chống rò rỉ và lây nhiễm chéo.\n- Thời gian thay: 12 – 24 tháng (tùy lượng dùng).\n- Giá thay lõi: 3.500.000đ.\n\n2. Bình ga CO2 (Tạo nước ga tươi): Dung tích 360g (làm được 90L nước ga ~ 270 ly).\n- Mua bình mới: 1.200.000đ.\n- Đổi/Nạp lại ga: 600.000đ.",
      "anh": [
        "https://content.pancake.vn/2-25/2025/4/15/8752d44ef224fe05bc9c54321d2efd8ec9a78bf0.jpg" // pii-ok: mã ảnh CDN
      ]
    },
    {
      "chu": "E xin phép gửi anh chị ảnh thực tế bên e lắp đặt cho nhà khách hàng ạ",
      "anh": [
        "https://content.pancake.vn/2-25/2025/4/16/b13724614c31d45ecba5029c76288865c2070b99.jpg", // pii-ok: mã ảnh CDN
        "https://content.pancake.vn/2-25/2025/5/5/9cdc957f6bca3a247b54e604f640ff329ebac44f.jpg", // pii-ok: mã ảnh CDN
        "https://content.pancake.vn/2-25/2025/7/6/047dadee3980157d9394a0fc7a44e8ecf74d0d3b.jpg", // pii-ok: mã ảnh CDN
        "https://content.pancake.vn/2-25/2025/5/5/c39b7364624eed9db44fa63b941c67a5c4e9a80a.jpg", // pii-ok: mã ảnh CDN
        "https://content.pancake.vn/2-25/2025/5/9/8005416e458eb2367993e96a7268bd4ff0706afa.jpg", // pii-ok: mã ảnh CDN
        "https://content.pancake.vn/2-25/2025/5/9/aced6f14b5afe8ad531820ec4c8ad782bde608c0.jpg", // pii-ok: mã ảnh CDN
        "https://content.pancake.vn/2-25/2025/7/6/73f5c5399d031e9b715d55ab7492739dd6cbb856.jpg" // pii-ok: mã ảnh CDN
      ]
    }
  ],
  "CTS10KM": [
    {
      "chu": "Dạ set máy lọc nước GE CTS10 có giá niêm yết là: 30.950.000đ\nTrong tháng này hãng đang có chương trình giảm 15% còn 26.307.500đ ạ và được tặng kèm 1 lõi lọc CFNC, 1 bình gas tạo nước sparkling và miễn phí vận chuyển toàn quốc ạ.",
      "anh": [
        "https://content.pancake.vn/2-2611/2026/11/19/087788c998656112f47a8a4968e347caa9ff6fe3.jpg" // pii-ok: mã ảnh CDN
      ]
    }
  ],
  "GN610product": [
    {
      "chu": "MÁY LỌC NƯỚC ÂM TỦ BẾP GE GN610 – CAO CẤP & NHỎ GỌN BẬC NHẤT\n\n1. Công nghệ G+ Mineral 3.0: Loại bỏ hoàn toàn chất độc hại nhưng giữ trọn khoáng chất tự nhiên (không bù khoáng nhân tạo). Đạt chuẩn nước uống trực tiếp của Bộ Y Tế (QCVN 6-1:2010/BYT).\n\n2. Giải pháp hoàn hảo cho Máy Ion Kiềm: Cung cấp nguồn nước đầu vào chuẩn sạch và giàu khoáng tự nhiên, giúp máy ion kiềm hoạt động bền bỉ, điện phân tối ưu.\n\n3. Thiết kế & Vận hành: Siêu nhỏ gọn, lắp âm tủ bếp gọn gàng. Máy điều khiển tự động hoàn toàn, vận hành bền bỉ (vượt qua 16 bài kiểm tra áp suất nghiêm ngặt).\n\n4. Hiệu suất: Công suất lọc 4000L, tốc độ dòng chảy lớn 1.5L/phút (lấy nước nhanh không cần chờ đợi).",
      "anh": [
        "https://content.pancake.vn/2-25/2025/5/12/66f6302c81a1cbb0e33439edfe53a831200f921c.jpg", // pii-ok: mã ảnh CDN
        "https://content.pancake.vn/2-24/2024/11/1/7307ee4b4934e0889b0353741065193b8e518d2b.jpg", // pii-ok: mã ảnh CDN
        "https://content.pancake.vn/2-25/2025/5/12/3837fac824033354782235161a1a167a37a63eba.jpg", // pii-ok: mã ảnh CDN
        "https://content.pancake.vn/2-25/2025/5/12/26a8cfb590f467392d4961cd62aa8013ba1e84b6.jpg", // pii-ok: mã ảnh CDN
        "https://content.pancake.vn/2-25/2025/5/12/01f1233324e4ac09e0b13918f47d8d0e6824a798.jpg", // pii-ok: mã ảnh CDN
        "https://content.pancake.vn/2-25/2025/5/12/65477094c895c6212dbcf2ff61d54c6fc239d06a.jpg" // pii-ok: mã ảnh CDN
      ]
    }
  ],
  "CTD50": [
    {
      "chu": "MÁY LỌC NƯỚC GE CTD50 (NÓNG - THƯỜNG) – THẾ HỆ MỚI\n\n1. Công nghệ G+ Mineral: Giữ trọn 8 khoáng chất tự nhiên, diệt khuẩn UV 100% tại vòi.\n\n2. Tùy chỉnh nhiệt độ: Xoay nút chỉnh chính xác từng độ (từ 45°C – 100°C) + 6 mức dung tích tiện lợi.\n\n3. Thiết kế linh hoạt: Lắp trực tiếp hoặc dùng bình chứa kháng khuẩn cao cấp (Bình thô 6L/Bình tinh khiết 2L).\n\n4. Thông minh: Màn hình LED cảm ứng, khóa trẻ em, tự động cảnh báo thay lõi và tiết kiệm nước vượt trội đến 78.8%.\n\n(Chi tiết thông số anh/chị xem thêm trên ảnh đính kèm giúp em nhé ạ!)",
      "anh": [
        "https://content.pancake.vn/2-2605/2026/5/19/058d3cc02223c1e2e64fe0cae265f16e6bb3c77b.jpg", // pii-ok: mã ảnh CDN
        "https://content.pancake.vn/2-2605/2026/5/19/e86782d33025e41e12baa3fd7ec28950fec9b326.jpg", // pii-ok: mã ảnh CDN
        "https://content.pancake.vn/2-2605/2026/5/19/427be9dafcf408125ebf87d1cf24620e14a0ab61.jpg", // pii-ok: mã ảnh CDN
        "https://content.pancake.vn/2-2510/2025/10/27/94950da2410dcb3b1d74e913b0c7ded0cd7772f4.jpg", // pii-ok: mã ảnh CDN
        "https://content.pancake.vn/2-2510/2025/10/8/82d41089653849131666a8b55a4a2f13168f0f2a.jpg", // pii-ok: mã ảnh CDN
        "https://content.pancake.vn/2-2510/2025/10/8/3c6a817fc3004477343c6b94bc3f3225e2342092.jpg" // pii-ok: mã ảnh CDN
      ]
    }
  ],
  "CTD50KM": [
    {
      "chu": "Dạ, máy lọc nước để bàn GE CTD50 hiện có giá niêm yết 𝟏𝟗.𝟗𝟓𝟎.𝟎𝟎𝟎đ ạ \nTrong tháng này, hãng đang có chương trình ưu đãi giảm 15% còn 𝟏𝟔.𝟗𝟓𝟕.𝟓𝟎𝟎đ \n\nNgoài ra, anh/chị còn được tặng 01 lõi lọc CFNC trị giá 5.000.000đ, đồng thời được miễn phí vận chuyển và lắp đặt trên toàn quốc ạ.",
      "anh": [
        "https://content.pancake.vn/2-2610/2026/10/6/cf57fc5fc71023c3f0acc3402f8188ed78ed4c2b.jpg" // pii-ok: mã ảnh CDN
      ]
    },
    {
      "chu": "Dạ, máy lọc nước để bàn GE CTD50 hiện có giá niêm yết 𝟏𝟗.𝟗𝟓𝟎.𝟎𝟎𝟎đ ạ\nTrong tháng này, hãng đang có chương trình ưu đãi giảm 15% còn 𝟏𝟔.𝟗𝟓𝟕.𝟓𝟎𝟎đ (Miễn phí vận chuyển và lắp đặt toàn quốc ạ)",
      "anh": [
        "https://content.pancake.vn/2-2604/2026/4/10/71c6aaa55ce7324fd6eb480c0f967a1474a1290f.jpg" // pii-ok: mã ảnh CDN
      ]
    }
  ],
  "CTD50lõi": [
    {
      "chu": "Dạ máy CTD50 tích hợp 4 bước lọc trong 1 lõi CFNC, thiết kế nhỏ gọn và hạn chế lây nhiễm chéo, rò rỉ nước giữa các lõi lọc.\n\nThời gian sử dụng: 12 - 24 tháng tuỳ thuộc vào lưu lượng nước sử dụng \nGiá thay lõi: 3.000.000đ",
      "anh": [
        "https://content.pancake.vn/2-2511/2025/11/27/cee1b7f0504d5ab79a3bfd79827340778ddd6e98.jpg", // pii-ok: mã ảnh CDN
        "https://content.pancake.vn/2-2511/2025/11/27/09c96ec5368bb189f40fc27f2353ed09555bf112.jpg", // pii-ok: mã ảnh CDN
        "https://content.pancake.vn/2-2511/2025/11/27/cee5f65c4b63806f98833c98a5be27703d8e47b6.jpg", // pii-ok: mã ảnh CDN
        "https://content.pancake.vn/2-2511/2025/11/27/cdc1d35590deb34e38334c73331c0288da8e2d12.jpg", // pii-ok: mã ảnh CDN
        "https://content.pancake.vn/2-2511/2025/11/27/a25efad10bb613073b6f42958e4f50f0bc5f754f.jpg", // pii-ok: mã ảnh CDN
        "https://content.pancake.vn/2-2511/2025/11/27/e0e924e576a0bed96487f16c6c8abb18708498a9.jpg" // pii-ok: mã ảnh CDN
      ]
    }
  ],
  "CTS20": [
    {
      "chu": "SIÊU PHẨM MÁY LỌC NƯỚC GE CTS20 (4 TRONG 1) – KẾT NỐI ĐƯỜNG NƯỚC TRỰC TIẾP\n\n- Đỉnh cao 4 chế độ: Lọc nước – Làm nóng – Làm lạnh – Tạo nước ga tươi Sparkling (gas mạnh 5g/L, 4 giây có ngay ly soda chuẩn quán).\n\n2. Công nghệ G+ Mineral: Giữ trọn 8 khoáng chất tự nhiên | Diệt khuẩn kép UV 99.999% (chuẩn QCVN 6-1 Bộ Y Tế).\n\n3. Công suất mạnh mẽ: Nước nóng 40L/giờ, nước lạnh 5L/giờ.\n\n4. Tiện ích: Kết nối trực tiếp đường nước tiện lợi, 8 mức nhiệt, 4 mức dung tích, màn hình LED cảm ứng và khóa trẻ em.\n\n(Chi tiết tính năng anh/chị xem thêm trên ảnh đính kèm giúp em ạ)",
      "anh": [
        "https://content.pancake.vn/2-2608/2026/8/21/a3ba53125c52056a6fa6265d936632c01aa1c486.jpg", // pii-ok: mã ảnh CDN
        "https://content.pancake.vn/2-2510/2025/10/27/56144972f1f3191fbe96b8f262b1e4d69c6de926.jpg", // pii-ok: mã ảnh CDN
        "https://content.pancake.vn/2-2608/2026/8/21/57d594cebb33800beada516ee6a87e89942e3127.jpg", // pii-ok: mã ảnh CDN
        "https://content.pancake.vn/2-2510/2025/10/8/17b3c2715a9f5c9e971bbfd6ed526c85f0a4f32f.jpg", // pii-ok: mã ảnh CDN
        "https://content.pancake.vn/2-2605/2026/5/19/ad0d24ea7d547a5ccc96d4483d5cc634bfa32c3a.jpg", // pii-ok: mã ảnh CDN
        "https://content.pancake.vn/2-2608/2026/8/21/f6e9e8bcabf0893c3a5f66ad23d4d3051820ca09.jpg", // pii-ok: mã ảnh CDN
        "https://content.pancake.vn/2-2608/2026/8/21/c5983e6f9b6a7df7a958172685756c791e1b8c24.jpg", // pii-ok: mã ảnh CDN
        "https://content.pancake.vn/2-2510/2025/10/8/1f94ae569af3188c97ce5ada2f1e7a9af55aa81c.jpg", // pii-ok: mã ảnh CDN
        "https://content.pancake.vn/2-2510/2025/10/27/fde85f7ce887e70ffab5e7a4cc7c5dbbda444fb4.jpg" // pii-ok: mã ảnh CDN
      ]
    }
  ],
  "CTS20KM": [
    {
      "chu": "Dạ, máy lọc nước để bàn GE CTS20 có giá niêm yết 𝟑𝟗.𝟗𝟓𝟎.𝟎𝟎𝟎đ ạ.\nTrong tháng này, hãng đang có chương trình ưu đãi giảm 15% còn 𝟑𝟑.𝟗𝟓𝟕.𝟓𝟎𝟎đ \n\nvà được tặng kèm quà tặng trị giá 16.950.000đ gồm 01 máy lọc nước âm tủ bếp GN610 cùng miễn phí vận chuyển và lắp đặt toàn quốc ạ.",
      "anh": [
        "https://content.pancake.vn/2-2611/2026/11/19/d2f0ea5e72477f508b65b17de181f4980599f066.jpg" // pii-ok: mã ảnh CDN
      ]
    },
    {
      "chu": "Dạ anh chị có thể đổi quà tặng sang chương trình như bên dưới ạ:\n\n1. 02 Bình gas cho chức năng sparkling\n2. 02 Lõi lọc PCF sử dụng 12 tháng\n3. 01 Lõi NF sử dụng 24 tháng\n4. 01 Gói test nước 7 khoáng & các chỉ số trị giá 3.000.000 VNĐ\n5. Miễn phí vận chuyển toàn quốc\n\n(Lõi và bình gas được tặng dưới dạng voucher để khách có thể đổi khi lõi cũ hết hạn)",
      "anh": [
        "https://content.pancake.vn/2-2611/2026/11/19/cb5d2227b2ba8ef0c8f256e29185d67f33012e56.jpg" // pii-ok: mã ảnh CDN
      ]
    },
    {
      "chu": "Dạ, máy lọc nước để bàn GE CTS20 có giá niêm yết 𝟑𝟗.𝟗𝟓𝟎.𝟎𝟎𝟎đ ạ.\nTrong tháng này, hãng đang có chương trình ưu đãi giảm 15% còn 𝟑𝟑.𝟗𝟓𝟕.𝟓𝟎𝟎đ (Miễn phí vận chuyển và lắp đặt toàn quốc)",
      "anh": [
        "https://content.pancake.vn/2-2608/2026/8/21/9ab8cf3d77852ff3ddfceb46ec3a30a86b38a4e1.jpg" // pii-ok: mã ảnh CDN
      ]
    }
  ],
  "CTS20lõi": [
    {
      "chu": "Dạ máy CTS20 sử dụng hệ thống lọc gồm 2 lõi PCF và NF, mỗi lõi tích hợp nhiều bước lọc trong một, thiết kế nằm ngang nhỏ gọn, chu trình kín giúp hạn chế lây nhiễm chéo và rò rỉ nước trong quá trình vận hành.\n\nBên trong hệ thống lõi lọc gồm:\n1. Lõi lọc Polypropylene Carbon (PCF):\n- Là bước lọc đầu tiên, có kích thước lọc nhỏ hơn 5µm.\n- Loại bỏ các hạt cặn, tạp chất hữu cơ và vô cơ hoà tan, khử clo dư, cải thiện mùi vị nước.\n- Đồng thời giúp bảo vệ và kéo dài tuổi thọ cho màng lọc NF phía sau.\n- Thời gian sử dụng: 12 tháng\n- Giá thay lõi: 1.500.000đ\n\n2. Màng lọc Nano (NF) - Công nghệ G+ Mineral độc quyền của GE:\n- Kích thước lọc đến 0,001 micron, ngăn chặn hiệu quả kim loại nặng, ion có hại, chất hữu cơ, virus, vi khuẩn.\n- Giữ lại 8 khoáng chất tự nhiên có lợi trong nước: Canxi, Magie, Natri, Stronti, Kali, Axit metasilicic, Kẽm, Selen.\n- Khoáng chất được giữ lại là khoáng tự nhiên sẵn có trong nguồn nước, ở trạng thái ion hoà tan, an toàn với hàm lượng phù hợp cho sử dụng hằng ngày và dễ hấp thu với cơ thể.\n- Thời gian sử dụng: 24 – 36 tháng (tuỳ thuộc vào chất lượng nguồn nước và lưu lượng sử dụng)\n- Giá thay lõi: 3.000.000đ\n\nLink sản phẩm tại Shopee: https://s.shopee.vn/9UwcmZQusj",
      "anh": [
        "https://content.pancake.vn/2-2608/2026/8/21/f6c0928064574c5c19d3e73a49de0d3543ca6ca6.jpg", // pii-ok: mã ảnh CDN
        "https://content.pancake.vn/2-2511/2025/11/27/ba4e7cacf18aa52da6cc47001bee4692b349408d.jpg", // pii-ok: mã ảnh CDN
        "https://content.pancake.vn/2-2511/2025/11/27/ab6c7706966d537069c0665bfc73955349805a76.jpg", // pii-ok: mã ảnh CDN
        "https://content.pancake.vn/2-2511/2025/11/27/ee64a55f11e3ab88de59aee942cf569228cc8755.jpg", // pii-ok: mã ảnh CDN
        "https://content.pancake.vn/2-2511/2025/11/27/09d06dc50163bbd974e65b6efdb1847ce3565a60.jpg" // pii-ok: mã ảnh CDN
      ]
    }
  ],
  "CTS20playlist": [
    {
      "chu": "Dạ em gửi anh/chị thêm playlist video về máy lọc nước GE CTS20 ạ.\nTrong playlist có video chuyên gia giới thiệu máy, video kỹ thuật hướng dẫn sử dụng và video trải nghiệm thực tế của khách hàng để mình tham khảo thêm nhé ạ.\nLink playlist: https://www.youtube.com/playlist?list=PLJQyDo_MRljl9k3oKxXHZOXGReuynko9b",
      "anh": []
    }
  ],
  "loctongplaylist": [
    {
      "chu": "Dạ em gửi anh/chị thêm playlist video về máy lọc nước tổng đầu nguồn ạ.\nTrong playlist có video chuyên gia giới thiệu máy, video kỹ thuật hướng dẫn sử dụng và video trải nghiệm thực tế của khách hàng để mình tham khảo thêm nhé ạ.\nLink playlist: https://youtube.com/playlist?list=PLJQyDo_MRljkajBnPitWmbq4g4hthH0wB&si=mRS5F_drqK4zRRvA",
      "anh": []
    }
  ],
  "CTS20lapdat": [
    {
      "chu": "Dạ đây là hình ảnh lắp đặt thực tế của máy GE CTS20\nKích thước máy (Sâu x Rộng x Cao): 400 x 280 x 455 mm",
      "anh": [
        "https://content.pancake.vn/2-2602/2026/2/4/96aa179a77fef6b83419ac1b648bdfe55b2a6934.jpg", // pii-ok: mã ảnh CDN
        "https://content.pancake.vn/2-2602/2026/2/4/3556db67240830a86e125a1833c91e1a6878d58f.jpg", // pii-ok: mã ảnh CDN
        "https://content.pancake.vn/2-2602/2026/2/4/6b2546e04de7e3e4fb68d8517be568ebc49c932c.jpg", // pii-ok: mã ảnh CDN
        "https://content.pancake.vn/2-2602/2026/2/4/52e80eb7eb8f1c0289ed0ad90bbc35b63e6827e4.jpg", // pii-ok: mã ảnh CDN
        "https://content.pancake.vn/2-2602/2026/2/4/feb3608acda5b023b73c7d4f946f51abe78c6b4c.jpg", // pii-ok: mã ảnh CDN
        "https://content.pancake.vn/2-2602/2026/2/4/afcb9c6561638ca71b2d50b51b1233b969fbc56b.jpg" // pii-ok: mã ảnh CDN
      ]
    }
  ],
  "quatangPOU": [
    {
      "chu": "GE là thương hiệu cao cấp toàn cầu với những quy định rất nghiêm ngặt về chính sách giá niêm yết để đảm bảo giá trị thương hiệu cũng như quyền lợi cho khách hàng. Vì vậy, đại diện hãng tại Việt Nam không thể can thiệp trực tiếp để giảm trừ vào giá máy.\n\nTuy nhiên, với mong muốn mang lại thêm giá trị lợi ích cho khách hàng, hãng tại Việt Nam tự cân đối ngân sách để tặng thêm quà tặng, giúp anh/chị có trải nghiệm sử dụng trọn vẹn nhất mà không làm ảnh hưởng đến giá trị sản phẩm chính. Nếu anh/chị không nhận quà, mức giá máy vẫn sẽ giữ nguyên theo đúng quy định của hãng.\n\nHy vọng anh/chị vẫn sẽ đón nhận món quà này như một sự chăm sóc thêm từ phía bên em ạ.",
      "anh": []
    }
  ],
  "sosanhwh2": [
    {
      "chu": "Em gửi anh/chị bảng giá 4 giải pháp lọc tổng GE. Nếu nhà mình là biệt thự/nhiều người thì dòng WH30A - 250 triệu hoặc WH30A ECO - 150 triệu là phù hợp nhất, còn căn hộ chung cư/ít người thì dòng WH15A - 180 triệu hoặc WH15A ECO - 120 triệu là phù hợp nhất ạ.",
      "anh": [
        "https://content.pancake.vn/2-2606/2026/6/20/caed49a6dda31f3dcd36a208e1a5a997f57382f1.jpg", // pii-ok: mã ảnh CDN
        "https://content.pancake.vn/2-2606/2026/6/20/cadd6612cabeaa098c69b87cedfed43e262eebeb.jpg", // pii-ok: mã ảnh CDN
        "https://content.pancake.vn/2-2606/2026/6/20/f2d4e51df11814317283b0cda0f566c79d0ea0a7.jpg", // pii-ok: mã ảnh CDN
        "https://content.pancake.vn/2-2606/2026/6/20/c88a0718d1e8c1d7aa5fcd8121c4e7aa193e6c42.jpg" // pii-ok: mã ảnh CDN
      ]
    }
  ]
};
