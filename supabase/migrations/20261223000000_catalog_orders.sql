-- Catalog orders contain the full list and specifications before the customer's comment.
-- Other forms retain the original limit. Replace the check atomically, including on reinstall.
alter table public.callback_requests
  drop constraint if exists callback_requests_message_check,
  add constraint callback_requests_message_check check (
    char_length(message) <= 600 or (
      char_length(message) <= 6000
      and page in ('/production/metal', '/production/advertising')
      and (message like E'Металлопрокат\n%' or message like E'Рекламные конструкции\n%')
    )
  );
