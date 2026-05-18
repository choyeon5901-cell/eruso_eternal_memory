import { useEffect, useRef } from "react";

function KakaoMapView({ place }) {
  const mapRef = useRef(null);

  useEffect(() => {
    if (!place) return;
    if (!mapRef.current) return;

    const kakaoMapKey = process.env.REACT_APP_KAKAO_MAP_KEY;

    console.log("카카오 키 로딩 여부:", !!kakaoMapKey);
    console.log("카카오 키 앞자리:", kakaoMapKey?.slice(0, 6));

    if (!kakaoMapKey) {
        console.warn("REACT_APP_KAKAO_MAP_KEY가 설정되지 않았습니다.");
        return;
    }

    const lat = Number(place["위도"]);
    const lng = Number(place["경도"]);

    console.log("지도 place:", place);
    console.log("지도 좌표:", lat, lng);

    if (!lat || !lng) {
        console.warn("위도/경도 정보가 없습니다.", place);
        return;
    }

    const loadMap = () => {
      if (!window.kakao || !window.kakao.maps) {
        console.warn("Kakao Map SDK가 아직 로드되지 않았습니다.");
        return;
      }

      window.kakao.maps.load(() => {
        const center = new window.kakao.maps.LatLng(lat, lng);

        const map = new window.kakao.maps.Map(mapRef.current, {
          center,
          level: 4,
        });

        const marker = new window.kakao.maps.Marker({
          position: center,
        });

        marker.setMap(map);

        const infoWindow = new window.kakao.maps.InfoWindow({
          content: `<div style="padding:8px;font-size:13px;white-space:nowrap;">${place["명칭"]}</div>`,
        });

        infoWindow.open(map, marker);
      });
    };

    const existingScript = document.getElementById("kakao-map-script");

    if (!existingScript) {
      const script = document.createElement("script");
      script.id = "kakao-map-script";
      script.src = `https://dapi.kakao.com/v2/maps/sdk.js?appkey=${kakaoMapKey}&autoload=false&libraries=services`;
      script.async = true;
      script.onload = loadMap;
      document.head.appendChild(script);
    } else {
      loadMap();
    }
  }, [place]);

  return (
    <div
      ref={mapRef}
      style={{
        width: "100%",
        height: "180px",
        borderRadius: "8px",
        border: "1px solid #d9e5df",
        margin: "10px 0",
        background: "#f4faf7",
      }}
    />
  );
}

export default KakaoMapView;