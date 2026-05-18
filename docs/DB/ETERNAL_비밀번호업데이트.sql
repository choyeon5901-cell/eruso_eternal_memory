UPDATE health_analysis_events
SET 작업자 =
    CASE
        WHEN 작업자 = '#1' THEN '이루소'
        WHEN 작업자 = '#2' THEN '장동혁'
    END
WHERE 작업자 IN ('#1', '#2');