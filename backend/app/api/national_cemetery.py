<<<<<<< HEAD
import os
=======
﻿import os
>>>>>>> dbdbc7421db3b7ad72a85662e9919b1d05bc8d57
import requests

from fastapi import APIRouter, HTTPException, Query

router = APIRouter(
    prefix="/api/national-cemeteries",
    tags=["NationalCemeteries"]
)

NATIONAL_CEMETERY_API_URL = (
    "https://api.odcloud.kr/api/"
    "15119448/v1/uddi:b70d1b64-0f8e-4294-b39c-b9a1278d7647"
)

# 공공데이터포털 승인 전에는 .env에 값을 비워두면 mock 모드로 동작
# 승인 후 backend/.env에 PUBLIC_DATA_SERVICE_KEY=실제인증키 입력
PUBLIC_DATA_SERVICE_KEY = os.getenv("PUBLIC_DATA_SERVICE_KEY")


MOCK_NATIONAL_CEMETERIES = [
    {
        "구분": "호국원",
        "명칭": "국립이천호국원",
        "주소": "경기도 이천시 설성면 노성로 260",
        "전화번호": "031-645-2331",
        "홈페이지 주소": "https://www.mpva.go.kr/icnc/index.do",
        "위도": 37.1389,
        "경도": 127.5224,
        "이동수단": "대중교통/자가용/도보",
        "비고": "승인 전 임시 데이터"
    },
    {
        "구분": "호국원",
        "명칭": "국립영천호국원",
        "주소": "경상북도 영천시 고경면 호국로 1720",
        "전화번호": "054-330-0850",
        "홈페이지 주소": "https://www.mpva.go.kr/ync/index.do",
        "위도": 35.9872,
        "경도": 128.9585,
        "이동수단": "대중교통/자가용/도보",
        "비고": "승인 전 임시 데이터"
    },
    {
        "구분": "호국원",
        "명칭": "국립임실호국원",
        "주소": "전북특별자치도 임실군 강진면 호국로 420",
        "전화번호": "063-640-6081",
        "홈페이지 주소": "https://www.mpva.go.kr/isnc/index.do",
        "위도": 35.5121,
        "경도": 127.1595,
        "이동수단": "대중교통/자가용/도보",
        "비고": "승인 전 임시 데이터"
    },
    {
        "구분": "호국원",
        "명칭": "국립괴산호국원",
        "주소": "충청북도 괴산군 문광면 호국로 159",
        "전화번호": "043-830-1134",
        "홈페이지 주소": "https://www.mpva.go.kr/gsnc/index.do",
        "위도": 36.7918,
        "경도": 127.8087,
        "이동수단": "대중교통/자가용/도보",
        "비고": "승인 전 임시 데이터"
    },
    {
        "구분": "호국원",
        "명칭": "국립산청호국원",
        "주소": "경상남도 산청군 단성면 목화로 170번길 57",
        "전화번호": "055-970-0770",
        "홈페이지 주소": "https://www.mpva.go.kr/scnc/index.do",
        "위도": 35.2942,
        "경도": 127.9645,
        "이동수단": "대중교통/자가용/도보",
        "비고": "승인 전 임시 데이터"
    }
]


@router.get("")
def get_national_cemeteries(
    page: int = Query(1, description="페이지 번호"),
    per_page: int = Query(100, description="페이지당 개수")
):
    # 승인 전: 인증키가 없으면 임시 데이터 반환
    if not PUBLIC_DATA_SERVICE_KEY:
        return {
            "success": True,
            "mode": "mock",
            "message": "공공데이터포털 기업회원 승인 대기 중입니다. 승인 전까지 임시 데이터를 반환합니다.",
            "data": {
                "page": page,
                "perPage": per_page,
                "totalCount": len(MOCK_NATIONAL_CEMETERIES),
                "data": MOCK_NATIONAL_CEMETERIES
            }
        }

    params = {
        "page": page,
        "perPage": per_page,
        "serviceKey": PUBLIC_DATA_SERVICE_KEY
    }

    try:
        response = requests.get(
            NATIONAL_CEMETERY_API_URL,
            params=params,
            timeout=10
        )

        response.raise_for_status()
        data = response.json()

        return {
            "success": True,
            "mode": "live",
            "source": "국가보훈부_국립묘지 현황",
            "data": data
        }

    except requests.exceptions.HTTPError:
        raise HTTPException(
            status_code=response.status_code,
            detail={
                "message": "공공데이터 API HTTP 오류",
                "status_code": response.status_code,
                "url": response.url,
                "response_text": response.text
            }
        )

    except requests.exceptions.Timeout:
        raise HTTPException(
            status_code=504,
            detail="공공데이터 API 응답 시간이 초과되었습니다."
        )

    except requests.exceptions.RequestException as e:
        raise HTTPException(
            status_code=502,
            detail=f"공공데이터 API 호출 실패: {str(e)}"
        )

    except ValueError:
        raise HTTPException(
            status_code=500,
            detail="공공데이터 API 응답이 JSON 형식이 아닙니다."
        )