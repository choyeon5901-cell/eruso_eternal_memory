### eruso_eternal-memory ###
SELECT * FROM users;
SELECT * FROM memorial_rooms;
SELECT * FROM deceased;
SELECT * FROM media;
SELECT * FROM memorial_photos;
SELECT * FROM messages;
SELECT * FROM memorial_room_change_logs;	//대장 이력 테이블명;
SELECT * FROM sms_notification_outbox; //SMS 발송 예약 대장 테이블;

# eruso_health_monitoring #
SELECT * FROM alerts;
SELECT * FROM cms_posts;
SELECT * FROM cms_screen_permissions;
SELECT * FROM cms_users;
SELECT * FROM health;
SELECT * FROM health_analysis_events;
SELECT * FROM worksafe_health;	//대장 이력 테이블명;


## health_analysis_events ##
SELECT COUNT(worker_name) FROM health_analysis_events;
SELECT * FROM health_analysis_events;
SELECT DISTINCT health_analysis_events
FROM workker_id;


SELECT
    worker_id,
    worker_name
FROM health_analysis_events;

SELECT
    id,
    email,
    password,
    name,
    phone AS encrypted_phone
FROM users;

SELECT
    id,
    CAST(AES_DECRYPT(UNHEX(email), 'SECRET_KEY') AS CHAR) AS email,
    CAST(AES_DECRYPT(UNHEX(name), 'SECRET_KEY') AS CHAR) AS name,
    CAST(AES_DECRYPT(UNHEX(phone), 'SECRET_KEY') AS CHAR) AS phone
FROM users;