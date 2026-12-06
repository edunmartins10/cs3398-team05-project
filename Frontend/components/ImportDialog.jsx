import { useEffect, useRef } from 'react';

export default function ImportDialog({ open, onClose, onSubmit, error }) {
  const dialogRef = useRef(null);

  useEffect(() => {
    const node = dialogRef.current;
    if (!node) return;
    if (open && !node.open) node.showModal();
    if (!open && node.open) node.close();
  }, [open]);

  return (
    <dialog
      className='absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2'
      ref={dialogRef}
      onClose={onClose}
      onCancel={onClose}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const form = e.currentTarget;
          onSubmit(form.restaurantName.value, form.menuText.value, form.restaurantZip.value);
        }}
      >
        <div className="dialoghead">
          <div>
            <div className="eyebrow">YOUR MENU, YOUR PRICES</div>
            <h2>Analyze a menu</h2>
          </div>
          <button type="button" className="close" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>
        <p>
          Paste menu rows in the format below. We’ll read them and calculate value instantly. This tool doesn’t fetch
          restaurant websites.
        </p>
        <label htmlFor="restaurantName">Restaurant name</label>
        <input id="restaurantName" name="restaurantName" maxLength={60} required placeholder="e.g. Campus Grill" />
        <label htmlFor="restaurantZip">Restaurant ZIP code <span className="optional">optional, used for distance estimates</span></label>
        <input id="restaurantZip" name="restaurantZip" inputMode="numeric" pattern="\d{5}" maxLength={5} placeholder="e.g. 78666" />
        <label htmlFor="menuText">One item per line: name | price | calories | protein (g) | role (optional)</label>
        <textarea
          id="menuText"
          name="menuText"
          required
          rows={7}
          placeholder={'Chicken sandwich | 5.49 | 460 | 28\nSmall fries | 2.29 | 300 | 4'}
        />
        <p className="fine">
          Use a period for decimals. Supply the first four fields; unknown nutrition won’t be guessed. The role can be
          entree, side, drink or add-on; leave it off if you are not sure. Imported menus last until you reload this page.
        </p>
        <div id="importError" role="alert">
          {error}
        </div>
        <button className="primary" type="submit">
          Analyze & compare →
        </button>
      </form>
    </dialog>
  );
}
