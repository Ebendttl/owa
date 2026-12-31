-- One row per day, per address and per rebuilt version. Load them with snowflake/load.mjs.
create database if not exists OWA; create schema if not exists OWA.YEAR; use schema OWA.YEAR;
create or replace table DAYS (day date primary key, contributions int);
create or replace table ADDRESSES (url string, repo string, sha string, deployed_at timestamp_tz, state string);
create or replace table VERSIONS (project string, sha string, made_at timestamp_tz, said string, picture_hash string, started boolean);
