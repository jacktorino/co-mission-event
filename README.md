# Co-Mission Event Platform

Co-Mission is a Laravel and Inertia React event-management platform for creating events, managing event teams, selling tickets, verifying manual payments, handling registrations, and publishing public event pages.

## Technology

- Laravel with PHP 8.3 or newer
- Inertia.js and React
- TypeScript
- Tailwind CSS
- SQLite for local development
- Vite for frontend bundling

## Implemented features

### Event creation and public pages

- Event creation supports category and event-type templates.
- Events keep their category banner when they are created.
- Events can use a template banner when no custom banner is uploaded.
- Public event pages include an event hero, registration form, ticket selection, manual payment instructions, GCash and PayMaya QR codes, payment-proof upload, and registration confirmation.
- Registration confirmation appears automatically without requiring a page refresh.
- Confirmation displays the attendee name, email, registration number, and QR code.
- Public pages include navigation back to the landing page.
- Registration and confirmation sections use a responsive bento-style layout.

### Event team permissions

Event organizers can invite organization members and choose the areas they can access:

- Event tools
- Schedule
- Ticketing and payments
- Registrations
- Attendees
- Check-in

Permissions are stored as JSON in the event_user.permissions column and validated against the current permission list in Organization::EVENT_PERMISSIONS.

Important behavior:

- Permission arrays are JSON-encoded before direct pivot-table writes.
- Accepted invitations serialize event permissions correctly.
- Unsupported or outdated permission keys are filtered when the event team is loaded.
- Empty permission selections are allowed.
- Assigned event permissions are checked before organization-level permissions.
- Organization owners and administrators retain organization-level access.
- Event staff only see the event areas granted to them.

The event team UI supports inviting a person by email, selecting permissions with visible checklist controls, editing roles and permissions, saving changes, and removing event access.

### Ticket creation and payment verification

Ticket management and payment verification are separate event areas:

- Create a Ticket: /events/{event}/tickets
- Verify Payments: /events/{event}/payments

Create a Ticket supports ticket categories, prices, limits, sales dates, descriptions, promo codes, payment instructions, and separate GCash and PayMaya QR-code uploads.

Verify Payments supports searchable payment records, table-format review, payment-proof dialogs, approve and reject actions, status badges, transaction-history menus, refund dialogs, and automatic attendee email notification after approval.

Payment uploads use fixed containers to prevent the page from unexpectedly jumping or panning when a file is selected.

### Registration and payment confirmation

After a public registration is submitted:

- The form is replaced automatically with the confirmation state.
- The attendee sees the registration status and registration information.
- The digital ticket QR code is displayed.
- Payment details and payment instructions remain accessible where applicable.
- The attendee receives an automatic email when manual payment is approved.

### Authentication and profile

- Login and registration pages use a split-screen layout.
- The dashboard preview is shown on the right side of the authentication layout.
- Google sign-in support is available through configured OAuth environment variables.
- User profiles support avatar upload, preview, camera edit control, name editing, and email editing.

OAuth secrets must only be stored in .env or the deployment secret manager. Never commit or share client secrets.

### Shared forbidden page

All web 403 Forbidden responses use a shared friendly page with:

- Shield alert icon
- Purple gradient visual design
- Clear access explanation
- Back navigation
- Dashboard navigation

API JSON responses continue to use normal JSON error responses.

## Important routes

| Purpose | Route |
| --- | --- |
| Landing page | / |
| Dashboard | /dashboard |
| Event overview | /events/{event} |
| Event team and settings | /events/{event}/edit |
| Create a Ticket | /events/{event}/tickets |
| Verify Payments | /events/{event}/payments |
| Registrations | /events/{event}/registrations |
| Attendees | /events/{event}/attendees |
| Check-in | /events/{event}/attendees/check-in |

## Development setup

Install dependencies:

    composer install
    npm install

Create the local environment and database:

    copy .env.example .env
    php artisan key:generate
    php artisan migrate

Start the application:

    composer run dev

Alternatively:

    php artisan serve
    npm run dev

## Validation commands

Frontend type check:

    npm run types:check

Format changed PHP files:

    vendor/bin/pint --dirty --format agent

Run tests:

    php artisan test --compact

## Permission implementation notes

The event permission source of truth is App\Models\Organization::EVENT_PERMISSIONS.

The current keys are:

    manage_registrations
    manage_attendees
    manage_checkins
    manage_event_features
    manage_schedule
    manage_tickets

The event_user.permissions column is a JSON column. Eloquent model casts apply to model attributes, but relationship pivot writes can bind arrays directly to SQL. Event-team controller write paths therefore explicitly JSON-encode permission arrays before calling syncWithoutDetaching or updateExistingPivot.

## Security notes

- Do not commit .env.
- Rotate OAuth client secrets if they are exposed.
- Keep payment QR-code uploads and payment proofs in protected storage where appropriate.
- Validate event permissions against the server-side allowlist.
- Do not rely on frontend permission visibility for authorization; protected routes use server-side event permission middleware.

## Hostinger deployment

The production domain for this project is:

    https://comission.uvbeams.com

The recommended workflow is GitHub plus Hostinger Git auto-deployment:

    edit code
    .\deploy-hostinger.ps1 -Message "Describe the change"
    git push origin main
    Hostinger automatically deploys the main branch

The helper script builds the Vite assets before committing. This is important because public/build is ignored during normal local development, while a standard PHP Git deployment needs the compiled frontend files available on the server.

### 1. Prepare the repository

1. Confirm the project is pushed to the GitHub repository.
2. Work on feature branches when possible.
3. Merge only tested changes into main.
4. Run the deployment helper from PowerShell:

    .\deploy-hostinger.ps1 -Message "Update event permissions"

The script runs npm run build, stages the source and compiled assets, creates the commit, and pushes main.

### 2. Create the Hostinger website

1. Open Hostinger hPanel.
2. Create or select the website for comission.uvbeams.com.
3. Choose a custom PHP/HTML website or the equivalent PHP website option.
4. Open the Git deployment option.
5. Choose Import your Git repository.
6. Connect GitHub and authorize the repository.
7. Select the repository and the main branch.
8. Choose the deployment root shown by hPanel.
9. Enable automatic deployment.

Hostinger's Git integration supports GitHub or GitLab repositories and can redeploy the selected branch after pushes. Use Hostinger's deployment history to confirm the commit and deployment status.

### After Hostinger shows Completed

The Git screen showing State: Completed means the repository files were copied successfully. Laravel still needs the following one-time server configuration:

1. Set the website PHP version to 8.3 or newer in Advanced, then PHP Configuration. Hostinger's current environment for this domain is PHP 8.3.37.
2. Set the website document root to the deployed project's public folder:

    /home/USERNAME/domains/comission.uvbeams.com/public_html/public

   The Git deployment root can remain public_html. Only the public subdirectory should be exposed to the browser.
3. Create the production .env file in the repository root, which is public_html, not inside public_html/public.
4. Create the Hostinger MySQL database and put its credentials in .env.
5. Open Hostinger SSH or the File Manager terminal and run:

    cd ~/domains/comission.uvbeams.com/public_html
    composer install --no-dev --prefer-dist --optimize-autoloader
    php artisan key:generate
    php artisan migrate --force
    php artisan storage:link
    php artisan optimize

6. Make sure storage and bootstrap/cache are writable.
7. Point the comission DNS record to Hostinger if the DNS is managed outside Hostinger.
8. Issue the SSL certificate and confirm that https://comission.uvbeams.com uses HTTPS.
9. Test login, event creation, public registration, QR-code display, payment approval email, and event-team permissions.

Do not upload .env to GitHub. Git auto-deployment will not overwrite it because it is ignored by Git.

### Composer deployment failure: incompatible lock file

If Hostinger shows:

    Your lock file does not contain a compatible set of packages. Please run composer update.

Do not run composer update on the server. The lock file is resolved for PHP 8.3.37, and the production Symfony packages are kept on the Symfony 7.4 line, which is compatible with Hostinger's PHP version.

Pull or redeploy the latest `main` commit, then run:

    cd ~/domains/comission.uvbeams.com/public_html
    composer install --no-dev --prefer-dist --optimize-autoloader

The `config.platform.php` setting in `composer.json` keeps local dependency resolution compatible with production even when local development uses a newer PHP version. Keep the lock file committed and use `composer update` locally when dependencies need to change.

### 3. Serve Laravel's public directory on Hostinger Web hosting

Hostinger Web hosting serves the website from `public_html` and may not provide a document-root field for the main website. This repository includes a root `.htaccess` that internally routes requests from `public_html` to Laravel's `public` directory while blocking application source files and dependencies.

Keep the Git deployment root as:

    /home/USERNAME/domains/comission.uvbeams.com/public_html

Do not move `public/index.php` or expose the repository folders directly. After deployment, confirm that `public/.htaccess` and `public/index.php` exist and that the root `.htaccess` is present.

Do not expose the repository root, .env, storage, vendor, or database files as the web document root.

### 4. Create the production database

1. In hPanel, open Databases and create a MySQL database and database user.
2. Record the database name, username, password, host, and port.
3. Use MySQL in production rather than the local SQLite database.
4. Keep the credentials private.

### 5. Configure the production environment

Create the production .env file on the server. Do not commit it to Git.

Use values similar to:

    APP_NAME="Co-Mission"
    APP_ENV=production
    APP_DEBUG=false
    APP_URL=https://comission.uvbeams.com
    APP_KEY=generate-a-new-production-key

    DB_CONNECTION=mysql
    DB_HOST=YOUR_HOSTINGER_DB_HOST
    DB_PORT=3306
    DB_DATABASE=u724192156_comission
    DB_USERNAME=YOUR_DATABASE_USER
    DB_PASSWORD=YOUR_DATABASE_PASSWORD

    SESSION_DRIVER=database
    CACHE_STORE=database
    QUEUE_CONNECTION=database
    FILESYSTEM_DISK=public

    MAIL_MAILER=smtp
    MAIL_HOST=YOUR_SMTP_HOST
    MAIL_PORT=465
    MAIL_USERNAME=YOUR_MAILBOX
    MAIL_PASSWORD=YOUR_MAILBOX_PASSWORD
    MAIL_ENCRYPTION=ssl
    MAIL_FROM_ADDRESS=YOUR_MAILBOX
    MAIL_FROM_NAME="Co-Mission"

    GOOGLE_CLIENT_ID=YOUR_GOOGLE_CLIENT_ID
    GOOGLE_CLIENT_SECRET=YOUR_GOOGLE_CLIENT_SECRET
    GOOGLE_REDIRECT_URI=https://comission.uvbeams.com/auth/google/callback

    VITE_APP_NAME="Co-Mission"

Generate the key on the server if APP_KEY is empty:

    php artisan key:generate --force

Never use APP_DEBUG=true on the public domain.

### 6. Run the one-time server commands

Connect using Hostinger SSH or the built-in File Manager terminal, move into the Laravel project directory, and run:

    composer install --no-dev --prefer-dist --optimize-autoloader
    php artisan migrate --force
    php artisan storage:link
    php artisan optimize

### MySQL error: SQLSTATE[HY000] [1045] Access denied

If `php artisan migrate --force` reports `Access denied for user`, MySQL rejected the credentials before Laravel could run the migration. In Hostinger hPanel, open Databases > MySQL databases and copy the exact database name, database username, database host, and password. Confirm that the user is assigned to that database with full privileges.

Update the production `.env` in `public_html` using the new password. Keep the password quoted if it contains special characters:

    DB_CONNECTION=mysql
    DB_HOST=THE_HOSTINGER_DATABASE_HOST
    DB_PORT=3306
    DB_DATABASE=THE_EXACT_DATABASE_NAME
    DB_USERNAME=THE_EXACT_DATABASE_USER
    DB_PASSWORD="THE_NEW_DATABASE_PASSWORD"

Then clear cached configuration and retry:

    cd ~/domains/comission.uvbeams.com/public_html
    php artisan optimize:clear
    php artisan migrate --force

If the error remains, test the credentials directly without placing the password in shell history:

Replace every `THE_...` placeholder below with the exact value from Hostinger. Do not type the placeholder text literally.

    mysql -h THE_HOSTINGER_DATABASE_HOST -P 3306 -u THE_EXACT_DATABASE_USER -p THE_EXACT_DATABASE_NAME

Enter the same password when prompted. If this direct test fails, reset the database user's password in hPanel and verify its database assignment. The IPv6 address shown after `@` in the error is the server's connecting address and is not the password or database host to enter in `.env`.

Ensure these directories are writable by the application:

    storage
    bootstrap/cache

If Hostinger's PHP configuration disables a required function, enable the function in hPanel PHP Configuration or contact Hostinger support.

### 7. Configure DNS and SSL

If uvbeams.com is using Hostinger nameservers, create the subdomain in hPanel and select comission.uvbeams.com as the website domain.

If DNS is managed elsewhere:

1. Open the DNS zone for uvbeams.com.
2. Add the A record Hostinger provides for the website:

    Type: A
    Name: comission
    Value: HOSTINGER_IPV4_ADDRESS

3. Wait for DNS propagation.
4. Return to Hostinger and issue the free SSL certificate.
5. Enable HTTPS and confirm that https://comission.uvbeams.com loads.

Do not guess the IP address; copy the current value from the Hostinger website or DNS instructions.

### 8. Test the first deployment

Check the following before sharing the domain:

- Landing page loads over HTTPS.
- Login and registration work.
- Google callback uses the HTTPS domain.
- A test event can be created.
- The event banner and uploaded files display.
- Public registration displays the QR code and confirmation.
- Payment approval sends the attendee email.
- Event team permissions show the correct sidebar items.
- A user without permission sees the friendly 403 page.
- No production page exposes a stack trace.

### 9. Normal release workflow

For each release:

1. Make changes locally.
2. Run the relevant tests and type checks.
3. Run the helper:

    .\deploy-hostinger.ps1 -Message "Short description of the release"

4. Open Hostinger deployment history.
5. Confirm that the new commit completed successfully.
6. Clear application caches over SSH only when needed:

    php artisan optimize:clear
    php artisan optimize

For migration changes, Hostinger must run:

    php artisan migrate --force

Take a Hostinger backup before production migrations that alter important data.

### Hostinger references

- Hostinger Git deployment: https://www.hostinger.com/support/1583302-how-to-deploy-a-git-repository-in-hostinger/
- Hostinger File Manager and terminal: https://www.hostinger.com/support/4548688-basic-actions-in-the-file-manager-in-hostinger/
- Hostinger symlinks: https://www.hostinger.com/support/1583694-how-to-create-a-symlink-at-hostinger/
