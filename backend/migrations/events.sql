CREATE TABLE IF NOT EXISTS `events` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `event_en` varchar(191) DEFAULT NULL,
  `note_en` text DEFAULT NULL,
  `event_zh` varchar(191) DEFAULT NULL,
  `note_zh` text DEFAULT NULL,
  `event_bm` varchar(191) DEFAULT NULL,
  `note_bm` text DEFAULT NULL,
  `fees` double(8,2) DEFAULT NULL,
  `date_from` date DEFAULT NULL,
  `date_to` date DEFAULT NULL,
  `status` int(11) DEFAULT NULL,
  `age` int(11) DEFAULT NULL,
  `videoTraining` int(11) DEFAULT NULL,
  `viewByGender` tinyint(4) DEFAULT NULL,
  `physicalMeeting` tinyint(1) DEFAULT NULL,
  `transportForm` tinyint(1) DEFAULT NULL,
  `ic_number` tinyint(1) DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `event_packages` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `events_id` int(11) NOT NULL,
  `package_name_en` varchar(191) DEFAULT NULL,
  `package_name_zh` varchar(191) DEFAULT NULL,
  `package_name_bm` varchar(191) DEFAULT NULL,
  `package_fee` double(8,2) DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `event_users` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `events_id` int(11) NOT NULL,
  `users_id` int(11) NOT NULL,
  `languages_id` int(11) DEFAULT NULL,
  `registerStatus` int(11) DEFAULT NULL,
  `paymentStatus` int(11) DEFAULT NULL,
  `videoTrainingOption` int(11) DEFAULT NULL,
  `registrationOption` int(11) DEFAULT NULL,
  `paymentSlip` varchar(191) DEFAULT NULL,
  `transportArrivalDt` date DEFAULT NULL,
  `transportArrivalTime` varchar(20) DEFAULT NULL,
  `transportArrivaInfo` varchar(100) DEFAULT NULL,
  `transportDepartDt` date DEFAULT NULL,
  `transportDepartTime` varchar(20) DEFAULT NULL,
  `transportDepartInfo` varchar(100) DEFAULT NULL,
  `transportRemark` varchar(100) DEFAULT NULL,
  `age` int(11) DEFAULT NULL,
  `remark` varchar(100) DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
