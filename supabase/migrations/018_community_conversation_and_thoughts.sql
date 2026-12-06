-- Add normal conversation and thoughts sharing types to Community Connect (help_requests)
alter type public.help_type add value if not exists 'conversation';
alter type public.help_type add value if not exists 'thoughts';

