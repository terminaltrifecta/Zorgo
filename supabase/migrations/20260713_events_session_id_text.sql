-- session_id was typed as uuid but POS and other clients use prefixed IDs (e.g. ses_*)
alter table events alter column session_id type text;
