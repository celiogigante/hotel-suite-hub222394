import * as React from "react";
import * as LabelPrimitive from "@radix-ui/react-label";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const labelVariants = cva("text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70");

const Label = React.forwardRef<
  React.ElementRef<typeof LabelPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof LabelPrimitive.Root> & VariantProps<typeof labelVariants>
>(({ className, ...props }, ref) => {
  const role = (props as any)['data-text-type'] || 'label:form';
  return <LabelPrimitive.Root ref={ref} data-text-type={role} className={cn(labelVariants(), className)} {...props} />;
});
Label.displayName = LabelPrimitive.Root.displayName;

export { Label };
