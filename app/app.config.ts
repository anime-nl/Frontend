const field = 'rounded-2xl bg-white ring-3 ring-inset ring-ink text-ink font-bold'
const fieldLooks = [
    {color: 'primary' as const, variant: 'outline' as const, class: {base: 'ring-3 ring-ink'}},
    // Nuxt UI makes the text smaller on wide screens
    {fixed: false, size: 'lg' as const, class: {base: 'md:text-[17px]'}}
]

export default defineAppConfig({
    ui: {
        button: {
            slots: {base: 'rounded-full justify-center font-black text-center cursor-pointer'},
            variants: {
                size: {
                    md: {base: 'min-h-12 px-5 py-2 text-base gap-2'},
                    lg: {base: 'min-h-13.5 px-7 py-2 text-lg gap-2.5'},
                    xl: {base: 'min-h-14.5 px-7 py-2 text-xl gap-2.5', leadingIcon: 'size-6'}
                }
            },
            compoundVariants: [
                {color: 'primary', variant: 'solid', class: {base: 'hover:bg-deep active:bg-deep hover:text-sun'}},
                {
                    color: 'secondary',
                    variant: 'solid',
                    class: {base: 'text-ink bg-sun hover:bg-butter active:bg-butter disabled:bg-sun'}
                },
                {color: 'neutral', variant: 'outline', class: {base: 'ring-3 ring-ink bg-white hover:bg-mist'}},
                {
                    color: 'primary',
                    variant: 'link',
                    class: {
                        base: 'min-h-11 px-0 text-base underline decoration-3 underline-offset-5 hover:text-[#0b5fa5]'
                    }
                }
            ],
            defaultVariants: {size: 'lg'}
        },
        input: {
            slots: {base: field},
            variants: {size: {lg: {base: 'min-h-13 px-3.5 text-[17px]'}}},
            compoundVariants: fieldLooks,
            defaultVariants: {size: 'lg'}
        },
        textarea: {
            slots: {base: field},
            variants: {size: {lg: {base: 'px-3.5 py-3 text-[17px]/[1.45]'}}},
            compoundVariants: fieldLooks,
            defaultVariants: {size: 'lg'}
        },
        select: {
            slots: {
                base: field,
                content: 'rounded-2xl ring-3 ring-ink shadow-none',
                item: 'font-bold text-base p-2.5',
                trailingIcon: 'text-ink'
            },
            variants: {size: {lg: {base: 'min-h-13 px-3.5 text-[17px]'}}},
            compoundVariants: fieldLooks,
            defaultVariants: {size: 'lg'}
        },
        selectMenu: {
            slots: {
                base: field,
                content: 'rounded-2xl ring-3 ring-ink shadow-none',
                item: 'font-bold text-base p-2.5',
                trailingIcon: 'text-ink'
            },
            variants: {size: {lg: {base: 'min-h-13 px-3.5 text-[17px]'}}},
            compoundVariants: fieldLooks,
            defaultVariants: {size: 'lg'}
        },
        formField: {
            slots: {label: 'font-extrabold text-base', error: 'mt-1.5 text-[15px] font-extrabold', hint: 'text-[15px]'},
            defaultVariants: {size: 'lg'}
        },
        checkbox: {
            slots: {
                root: 'items-center min-h-11',
                base: 'rounded-md bg-white ring-3 ring-ink',
                label: 'font-extrabold'
            },
            variants: {size: {xl: {base: 'size-6', wrapper: 'text-base ms-3', icon: 'size-5'}}},
            defaultVariants: {size: 'xl'}
        },
        radioGroup: {
            slots: {base: 'bg-white ring-3 ring-ink', label: 'font-black', wrapper: 'text-lg'},
            variants: {size: {xl: {base: 'size-6.5', wrapper: 'text-lg', container: 'h-7'}}},
            defaultVariants: {size: 'xl'}
        },
        alert: {
            slots: {
                root: 'rounded-3xl px-5',
                title: 'text-lg font-black',
                description: 'text-base font-bold opacity-100'
            }
        },
        toast: {
            slots: {
                root: 'rounded-3xl ring-3 ring-ink shadow-none',
                title: 'text-base font-black',
                description: 'text-[15px] font-bold'
            }
        },
        breadcrumb: {
            slots: {
                list: 'flex-wrap gap-x-2.5 gap-y-0',
                link: 'py-2 text-[15px] text-ink font-extrabold',
                linkLabel: 'whitespace-normal overflow-visible',
                separatorIcon: 'size-3.5 text-ink'
            },
            variants: {active: {false: {link: 'text-ink font-extrabold'}}},
            compoundVariants: [
                {disabled: false, active: false, to: true, class: {link: 'underline underline-offset-4'}},
                {color: 'primary', active: true, class: {link: 'text-ink font-extrabold'}}
            ]
        },
        accordion: {
            slots: {
                root: 'flex flex-col gap-2.5',
                item: 'border-0 rounded-3xl bg-mist',
                trigger: 'min-h-15 px-5.5 py-3.5 text-lg/tight font-black cursor-pointer',
                trailingIcon: 'size-6 group-data-[state=open]:rotate-45 [&_*]:stroke-[3.5]',
                body: 'px-5.5 pb-5 text-[17px] max-w-[42em]'
            }
        }
    }
})
