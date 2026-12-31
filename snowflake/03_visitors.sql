-- A user for the website that can do four things only: copy one table, delete its copy, undelete it, and look at it.
-- Run once as ACCOUNTADMIN, with your own public key in place of the dots.
use role accountadmin;
create schema if not exists OWA.VISITORS data_retention_time_in_days = 1;
create role if not exists OWA_VISITOR;
grant usage on database OWA to role OWA_VISITOR;
grant usage on schema OWA.YEAR to role OWA_VISITOR;
grant select on table OWA.YEAR.DAYS to role OWA_VISITOR;
grant usage, create table on schema OWA.VISITORS to role OWA_VISITOR;
create user if not exists OWA_SITE type = service default_role = OWA_VISITOR rsa_public_key = '...';
grant role OWA_VISITOR to user OWA_SITE;
